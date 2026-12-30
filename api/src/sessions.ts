import { createHash, randomBytes } from "node:crypto";
import type { Request, RequestHandler, Response } from "express";
import { redis } from "./redis.js";
import { record, shorten, timed } from "./trace.js";

export type User = { id: number; username: string };

const COOKIE = "session";
const SESSION_SECONDS = 7 * 24 * 60 * 60;

const cookieOptions = {
  httpOnly: true, // scripts on the page cannot read it
  sameSite: "lax", // other sites cannot send it with their forms
  secure: process.env.NODE_ENV === "production", // HTTPS only, once deployed
  path: "/",
} as const;

// Redis stores a hash of the ID, so reading Redis is not enough to log in as someone.
const keyFor = (id: string) => `session:${createHash("sha256").update(id).digest("hex")}`;
const shortKey = (key: string) => shorten(key, 16);

export async function createSession(user: User, seconds = SESSION_SECONDS): Promise<string> {
  const id = randomBytes(32).toString("base64url");
  const key = keyFor(id);
  const [, ms] = await timed(() => redis.set(key, JSON.stringify(user), { EX: seconds }));
  record({
    type: "session.created",
    ok: true,
    ms,
    key: shortKey(key),
    username: user.username,
    code: `SET ${shortKey(key)} {"id":${user.id},"username":"${user.username}"} EX ${seconds}`,
  });
  return id;
}

export async function logIn(res: Response, user: User): Promise<void> {
  const id = await createSession(user);
  res.cookie(COOKIE, id, { ...cookieOptions, maxAge: SESSION_SECONDS * 1000 });
  record({
    type: "cookie.set",
    ok: true,
    code: `Set-Cookie: ${COOKIE}=${shorten(id, 6)}; HttpOnly; SameSite=Lax; Max-Age=${SESSION_SECONDS}`,
  });
}

export async function logOut(req: Request, res: Response): Promise<void> {
  const id = sessionId(req);
  if (id) {
    const key = keyFor(id);
    const [, ms] = await timed(() => redis.del(key));
    record({ type: "session.deleted", ok: true, ms, key: shortKey(key), code: `DEL ${shortKey(key)}` });
  }
  res.clearCookie(COOKIE, cookieOptions);
  record({ type: "cookie.cleared", ok: true, code: `Set-Cookie: ${COOKIE}=; Expires=1 Jan 1970` });
}

export async function findUser(req: Request): Promise<User | null> {
  const id = sessionId(req);
  if (!id) {
    record({ type: "session.none", ok: false });
    return null;
  }
  const key = keyFor(id);
  const [saved, ms] = await timed(() => redis.get(key));
  const user: User | null = saved ? JSON.parse(saved) : null;
  record({
    type: "session.read",
    ok: user !== null,
    ms,
    key: shortKey(key),
    username: user?.username,
    code: `GET ${shortKey(key)}`,
  });
  return user;
}

// Lets only logged-in users through, and remembers who they are.
export const requireUser: RequestHandler = async (req, res, next) => {
  const user = await findUser(req);
  if (!user) {
    res.status(401).json({ error: "Please log in first" });
    return;
  }
  res.locals.user = user;
  next();
};

export const userOf = (res: Response): User => res.locals.user;
export const cookieHeader = (id: string) => `${COOKIE}=${id}`;

function sessionId(req: Request): string | null {
  for (const part of (req.get("Cookie") ?? "").split(";")) {
    const [name, value] = part.trim().split("=");
    if (name === COOKIE && value) return value;
  }
  return null;
}
