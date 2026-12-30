export type User = { id: number; username: string };
export type EventSummary = { id: number; title: string; venue: string; startsAt: string; price: number };
export type EventDetails = EventSummary & { seats: { label: string; taken: boolean }[] };

// One thing a server did while handling a click, as recorded by the API.
export type Step = {
  type: string;
  ok: boolean;
  ms?: number;
  code?: string;
  server?: string;
  username?: string;
  key?: string;
  hash?: string;
  problem?: string;
  title?: string;
  count?: number;
  fails?: number;
  max?: number;
  duplicate?: boolean;
};

// Everything the side panel needs to replay one click.
export type Run = { id: string; request: string; status: number; ms: number; steps: Step[] };

export type Reply<T> = { data?: T; error?: string; run: Run };

export async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<Reply<T>> {
  const id = crypto.randomUUID();
  const start = performance.now();
  const res = await fetch(`/api${path}`, {
    method,
    headers: { "X-Trace-Id": id, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  const ms = Math.round(performance.now() - start);
  const trace = await fetch(`/api/traces/${id}`);
  const steps: Step[] = trace.ok ? await trace.json() : [];
  const run = { id, request: `${method} ${path}`, status: res.status, ms, steps };
  return res.ok
    ? { data: json as T, run }
    : { error: json?.error ?? "The site is not responding. Try again.", run };
}

export async function currentUser(): Promise<User | null> {
  const res = await fetch("/api/me");
  return res.ok ? (await res.json()).user : null;
}
