import { createHash, randomBytes } from "node:crypto";
import { redis } from "./redis.js";
import { record, shorten, timed } from "./trace.js";

// A session is a random ID. Redis remembers which user it belongs to.
export type User = { id: number; username: string };

export const SESSION_SECONDS = 7 * 24 * 60 * 60;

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
    username: user.username,
    code: `SET ${shortKey(key)} {"id":${user.id},"username":"${user.username}"} EX ${seconds}`,
  });
  return id;
}

export async function readSession(id: string): Promise<User | null> {
  const key = keyFor(id);
  const [saved, ms] = await timed(() => redis.get(key));
  const user: User | null = saved ? JSON.parse(saved) : null;
  record({ type: "session.read", ok: user !== null, ms, username: user?.username, code: `GET ${shortKey(key)}` });
  return user;
}

export async function deleteSession(id: string): Promise<void> {
  const key = keyFor(id);
  const [, ms] = await timed(() => redis.del(key));
  record({ type: "session.deleted", ok: true, ms, code: `DEL ${shortKey(key)}` });
}
