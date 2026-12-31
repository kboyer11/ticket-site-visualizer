import type { Request, RequestHandler, Response } from "express";
import { createSession, deleteSession, readSession, SESSION_SECONDS, type User } from "./sessions.js";
import { createToken, readToken, TOKEN_SECONDS } from "./tokens.js";
import { record, shorten } from "./trace.js";

// Two ways to stay logged in. Both travel in a cookie; they differ in what the cookie holds.
export type Kind = "session" | "jwt";
export const isKind = (value: unknown): value is Kind => value === "session" || value === "jwt";

const COOKIES: Record<Kind, string> = { session: "session", jwt: "token" };
const SECONDS: Record<Kind, number> = { session: SESSION_SECONDS, jwt: TOKEN_SECONDS };

// For the "try the old cookie" demonstration only. A real site would not keep this.
const OLD_COOKIE = "old-login";
const OLD_SECONDS = 10 * 60;

const cookieOptions = {
  httpOnly: true, // scripts on the page cannot read it
  sameSite: "lax", // other sites cannot send it with their forms
  secure: process.env.NODE_ENV === "production", // HTTPS only, once deployed
  path: "/",
} as const;

export async function logIn(res: Response, user: User, kind: Kind): Promise<void> {
  const value = kind === "jwt" ? await createToken(user) : await createSession(user);
  res.cookie(COOKIES[kind], value, { ...cookieOptions, maxAge: SECONDS[kind] * 1000 });
  res.clearCookie(COOKIES[kind === "jwt" ? "session" : "jwt"], cookieOptions);
  res.clearCookie(OLD_COOKIE, cookieOptions);
  record({
    type: "cookie.set",
    ok: true,
    code: `Set-Cookie: ${COOKIES[kind]}=${shorten(value, 6)}; HttpOnly; SameSite=Lax; Max-Age=${SECONDS[kind]}`,
  });
}

export async function logOut(req: Request, res: Response): Promise<void> {
  const held = heldBy(req);
  if (held) {
    await forget(held);
    res.cookie(OLD_COOKIE, `${held.kind}:${held.value}`, { ...cookieOptions, maxAge: OLD_SECONDS * 1000 });
  }
  for (const name of Object.values(COOKIES)) res.clearCookie(name, cookieOptions);
  record({ type: "cookie.cleared", ok: true, code: `Set-Cookie: ${COOKIES[held?.kind ?? "session"]}=; Expires=1 Jan 1970` });
}

export async function switchLogin(req: Request, res: Response, kind: Kind): Promise<void> {
  const held = heldBy(req);
  if (held?.kind === "session") await deleteSession(held.value);
  await logIn(res, userOf(res), kind);
}

export async function findLogin(req: Request): Promise<{ user: User; kind: Kind } | null> {
  const held = heldBy(req);
  if (!held) {
    record({ type: "session.none", ok: false });
    return null;
  }
  const user = await check(held);
  return user && { user, kind: held.kind };
}

export async function tryOldCookie(req: Request): Promise<User | null> {
  const [kind, value] = (cookie(req, OLD_COOKIE) ?? "").split(":");
  if (!isKind(kind) || !value) {
    record({ type: "session.none", ok: false });
    return null;
  }
  return check({ kind, value });
}

// Lets only logged-in users through, and remembers who they are.
export const requireUser: RequestHandler = async (req, res, next) => {
  const login = await findLogin(req);
  if (!login) {
    res.status(401).json({ error: "Please log in first" });
    return;
  }
  res.locals.user = login.user;
  next();
};

export const userOf = (res: Response): User => res.locals.user;
export const sessionCookie = (id: string) => `${COOKIES.session}=${id}`;

type Held = { kind: Kind; value: string };

const check = ({ kind, value }: Held) => (kind === "jwt" ? readToken(value) : readSession(value));

async function forget({ kind, value }: Held): Promise<void> {
  if (kind === "session") return deleteSession(value);
  // No server keeps a list of tokens, so there is nothing to delete.
  record({ type: "token.kept", ok: true });
}

function heldBy(req: Request): Held | null {
  for (const kind of ["jwt", "session"] as const) {
    const value = cookie(req, COOKIES[kind]);
    if (value) return { kind, value };
  }
  return null;
}

function cookie(req: Request, wanted: string): string | null {
  for (const part of (req.get("Cookie") ?? "").split(";")) {
    const at = part.indexOf("=");
    if (part.slice(0, at).trim() === wanted) return decodeURIComponent(part.slice(at + 1).trim()) || null;
  }
  return null;
}
