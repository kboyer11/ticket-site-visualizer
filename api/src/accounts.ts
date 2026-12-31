import { Router } from "express";
import { isDuplicate, query } from "./db.js";
import { checkPassword, hashPassword, readHash } from "./passwords.js";
import { redis } from "./redis.js";
import { findLogin, isKind, type Kind, logIn, logOut, requireUser, switchLogin, tryOldCookie, userOf } from "./logins.js";
import type { User } from "./sessions.js";
import { record, shorten, timed } from "./trace.js";

export const accounts = Router();

const MAX_FAILS = 5;
const FAIL_WINDOW_SECONDS = 60;

accounts.post("/signup", async (req, res) => {
  const { username, password, problem } = readForm(req.body);
  record({ type: "input.checked", ok: !problem, problem });
  if (problem) {
    res.status(400).json({ error: problem });
    return;
  }

  const [hash, ms] = await timed(() => hashPassword(password));
  const parts = readHash(hash);
  record({
    type: "password.hashed",
    ok: true,
    ms,
    salt: shorten(parts.salt, 8),
    hash: shorten(parts.hash, 8),
    code: `scrypt(password, salt = ${shorten(parts.salt, 8)}, N = ${parts.cost.N})\n= ${shorten(parts.hash, 8)}`,
  });

  let user: User;
  try {
    [user] = await query<User>(
      "user.saved",
      "INSERT INTO users (username, password_hash)\nVALUES ($1, $2)\nRETURNING id, username",
      [username, hash],
      ([row]) => ({ id: row.id, username, hash: shorten(parts.hash, 8) }),
    );
  } catch (err) {
    if (!isDuplicate(err)) throw err;
    res.status(409).json({ error: "That username is taken" });
    return;
  }
  const kind = wantedKind(req.body);
  await logIn(res, user, kind);
  res.status(201).json({ ...user, kind });
});

accounts.post("/login", async (req, res) => {
  const { username, password, problem } = readForm(req.body);
  record({ type: "input.checked", ok: !problem, problem });
  if (problem) {
    res.status(400).json({ error: "Wrong username or password" });
    return;
  }

  // Slows down anyone guessing passwords.
  const failsKey = `login-fails:${username}:${req.ip}`;
  const [fails, ms] = await timed(async () => Number(await redis.get(failsKey)));
  const blocked = fails >= MAX_FAILS;
  record({ type: "limit.checked", ok: !blocked, ms, fails, max: MAX_FAILS, code: `GET login-fails:${username}\n= ${fails}` });
  if (blocked) {
    res.status(429).json({ error: "Too many wrong passwords. Try again in a minute." });
    return;
  }

  const [found] = await query<User & { password_hash: string }>(
    "user.found",
    "SELECT id, username, password_hash\n  FROM users\n WHERE username = $1",
    [username],
    (rows) => ({ username, found: rows.length > 0 }),
  );
  const [matches, checkMs] = await timed(() => checkPassword(password, found?.password_hash ?? ""));
  const parts = readHash(found?.password_hash ?? "");
  record({
    type: "password.compared",
    ok: matches,
    ms: checkMs,
    hash: shorten(parts.hash, 8),
    code: parts.hash
      ? `scrypt(password, salt = ${shorten(parts.salt, 8)}, N = ${parts.cost.N})\n${matches ? "=" : "≠"} ${shorten(parts.hash, 8)}`
      : "No stored hash to compare with",
  });
  if (!matches) {
    await redis.multi().incr(failsKey).expire(failsKey, FAIL_WINDOW_SECONDS).exec();
    // The same message either way, so it doesn't reveal which usernames exist.
    res.status(401).json({ error: "Wrong username or password" });
    return;
  }

  await redis.del(failsKey);
  const user = { id: found.id, username: found.username };
  const kind = wantedKind(req.body);
  await logIn(res, user, kind);
  res.json({ ...user, kind });
});

accounts.post("/logout", async (req, res) => {
  await logOut(req, res);
  res.json({ ok: true });
});

accounts.get("/me", async (req, res) => {
  const login = await findLogin(req);
  res.json({ user: login && { ...login.user, kind: login.kind } });
});

// Swaps a login between a session and a JWT, without asking for the password again.
accounts.post("/login/kind", requireUser, async (req, res) => {
  const kind = wantedKind(req.body);
  await switchLogin(req, res, kind);
  res.json({ ...userOf(res), kind });
});

// Plays the part of someone who copied your cookie before you logged out.
accounts.post("/old-cookie", async (req, res) => {
  const user = await tryOldCookie(req);
  if (!user) {
    res.status(401).json({ error: "The old cookie no longer works" });
    return;
  }
  res.json({ username: user.username });
});

const wantedKind = (body: { kind?: unknown } | undefined): Kind => (isKind(body?.kind) ? body.kind : "session");

function readForm(body: { username?: unknown; password?: unknown } | undefined) {
  const username = typeof body?.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  let problem: string | undefined;
  if (!/^[a-z0-9_]{3,20}$/.test(username)) {
    problem = "Usernames need 3 to 20 letters, digits, or underscores";
  } else if (password.length < 8 || password.length > 128) {
    problem = "Passwords need 8 to 128 characters";
  }
  return { username, password, problem };
}
