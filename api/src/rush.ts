// A simulated crowd: real requests from made-up buyers, all wanting the same few seats.
import { randomBytes } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { Router } from "express";
import { isDuplicate, pool } from "./db.js";
import { redis } from "./redis.js";
import { requireUser, sessionCookie, userOf } from "./logins.js";
import { createSession } from "./sessions.js";
import { serverName } from "./servers.js";

export const rush = Router();

const BUYERS = 1000;
const SEATS = 40;
const ARRIVE_WITHIN_MS = 10_000;
const KEEP_SECONDS = 600;
const LB_URL = process.env.LB_URL;
const VALID_RUN = /^[a-f0-9]{16}$/;

const statsKey = (run: string) => `rush:${run}`;
const seatsKey = (run: string) => `rush:${run}:seats`;

rush.post("/rush", async (_req, res) => {
  // Only one crowd at a time.
  const started = await redis.set("rush:running", "1", { NX: true, EX: 60 });
  if (!started) {
    res.status(409).json({ error: "A rush is already running" });
    return;
  }
  const run = randomBytes(8).toString("hex");
  await redis.multi().hSet(statsKey(run), { startedAt: Date.now() }).expire(statsKey(run), KEEP_SECONDS).exec();
  // Reply now. The page follows along by asking for the numbers.
  sendCrowd(run)
    .catch((err) => console.error("Rush failed:", err))
    .finally(() => Promise.all([redis.hSet(statsKey(run), "finishedAt", Date.now()), redis.del("rush:running")]))
    .catch((err) => console.error(err));
  res.status(202).json({ run, buyers: BUYERS, seats: SEATS });
});

async function sendCrowd(run: string): Promise<void> {
  await pool.query("DELETE FROM rush_tickets WHERE created_at < now() - interval '10 minutes'");
  await Promise.all(Array.from({ length: BUYERS }, (_, n) => sendBuyer(run, n + 1)));
}

async function sendBuyer(run: string, n: number): Promise<void> {
  await sleep(Math.random() * ARRIVE_WITHIN_MS);
  const session = await createSession({ id: -n, username: `buyer${n}` }, 60);
  const seat = 1 + Math.floor(Math.random() * SEATS);
  await redis.hIncrBy(statsKey(run), "sent", 1);
  const start = performance.now();
  const res = await fetch(`${LB_URL}/rush/${run}/tickets`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Cookie: sessionCookie(session) },
    body: JSON.stringify({ seat }),
  }).catch(() => null);
  await res?.arrayBuffer().catch(() => {});
  const ms = Math.round(performance.now() - start);
  const stats = redis.multi().hIncrBy(statsKey(run), "totalMs", ms);
  if (!res || (res.status !== 201 && res.status !== 409)) stats.hIncrBy(statsKey(run), "failed", 1);
  await stats.exec();
}

// The same path a real purchase takes: session check, then an insert the UNIQUE rule can refuse.
rush.post("/rush/:run/tickets", requireUser, async (req, res) => {
  const run = String(req.params.run);
  const seat = Number(req.body?.seat);
  if (!VALID_RUN.test(run) || !Number.isInteger(seat) || seat < 1 || seat > SEATS) {
    res.status(400).json({ error: "Invalid seat" });
    return;
  }
  let sold = true;
  try {
    await pool.query("INSERT INTO rush_tickets (run, seat, buyer) VALUES ($1, $2, $3)", [
      run,
      seat,
      userOf(res).username,
    ]);
  } catch (err) {
    if (!isDuplicate(err)) throw err;
    sold = false;
  }
  const stats = redis
    .multi()
    .hIncrBy(statsKey(run), serverName, 1)
    .hIncrBy(statsKey(run), sold ? "sold" : "refused", 1);
  if (sold) stats.sAdd(seatsKey(run), String(seat)).expire(seatsKey(run), KEEP_SECONDS);
  await stats.exec();
  res.status(sold ? 201 : 409).json({ sold });
});

rush.get("/rush/:run", async (req, res) => {
  const run = String(req.params.run);
  const [stats, seats] = VALID_RUN.test(run)
    ? await Promise.all([redis.hGetAll(statsKey(run)), redis.sMembers(seatsKey(run))])
    : [{} as Record<string, string>, []];
  if (!stats.startedAt) {
    res.status(404).json({ error: "Rush not found" });
    return;
  }
  const count = (name: string) => Number(stats[name] ?? 0);
  const answered = count("sold") + count("refused");
  res.json({
    done: stats.finishedAt !== undefined,
    servers: { "api-1": count("api-1"), "api-2": count("api-2"), "api-3": count("api-3") },
    sold: count("sold"),
    refused: count("refused"),
    failed: count("failed"),
    inFlight: Math.max(0, count("sent") - answered - count("failed")),
    averageMs: answered ? Math.round(count("totalMs") / answered) : 0,
    elapsedMs: (Number(stats.finishedAt) || Date.now()) - count("startedAt"),
    soldSeats: seats.map(Number),
  });
});
