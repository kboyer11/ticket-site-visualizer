import { AsyncLocalStorage } from "node:async_hooks";
import type { RequestHandler } from "express";
import { redis } from "./redis.js";
import { serverName, serverTotals } from "./servers.js";

// One thing the server did while handling a click. The side panel turns these into animations.
export type Step = {
  type: string;
  ok: boolean;
  ms?: number;
  code?: string; // the real query or command, with secrets shortened
  [detail: string]: unknown;
};

type Trace = { id: string; steps: Step[] };

const VALID_ID = /^[\w-]{16,64}$/;
const KEEP_SECONDS = 600;
const current = new AsyncLocalStorage<Trace>();

export function record(step: Step): void {
  current.getStore()?.steps.push(step);
}

export async function timed<T>(work: () => Promise<T>): Promise<[T, number]> {
  const start = performance.now();
  const result = await work();
  return [result, Number((performance.now() - start).toFixed(2))];
}

// Never record passwords, full hashes, or full session IDs. Show only the start.
export function shorten(value: unknown, keep = 24): string {
  const text = String(value);
  return text.length > keep ? `${text.slice(0, keep)}…` : text;
}

// Records requests that send X-Trace-Id. The trace is saved before the reply goes out,
// in Redis, because the browser's next request may reach a different server.
export const traceRequests: RequestHandler = async (req, res, next) => {
  const id = req.get("X-Trace-Id");
  if (!id || !VALID_ID.test(id)) return next();

  const trace: Trace = { id, steps: [{ type: "lb.forward", ok: true, server: serverName, ...(await serverTotals()) }] };
  const send = res.json.bind(res);
  res.json = (body) => {
    redis
      .set(`trace:${id}`, JSON.stringify(trace.steps), { EX: KEEP_SECONDS })
      .catch((err: Error) => console.error("Could not save trace:", err.message))
      .finally(() => send(body));
    return res;
  };
  current.run(trace, () => next());
};

export async function readTrace(id: string): Promise<Step[] | null> {
  const saved = await redis.get(`trace:${id}`);
  return saved ? JSON.parse(saved) : null;
}
