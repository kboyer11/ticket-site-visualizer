export type LoginKind = "session" | "jwt";
export type User = { id: number; username: string; kind: LoginKind };
export type EventSummary = { id: number; title: string; venue: string; startsAt: string; price: number };
export type EventDetails = EventSummary & { seats: { label: string; taken: boolean }[] };

export type Ticket = { id: number; seat: string; title: string; venue: string; startsAt: string };
export type Rush = { run: string; buyers: number; seats: number };
export type RushStats = {
  done: boolean;
  servers: Record<string, number>;
  sold: number;
  refused: number;
  failed: number;
  inFlight: number;
  averageMs: number;
  elapsedMs: number;
  soldSeats: number[];
};

// One thing a server did while handling a click, as recorded by the API.
export type Step = {
  type: string;
  ok: boolean;
  ms?: number;
  code?: string;
  server?: string;
  handled?: Record<string, number>;
  addresses?: Record<string, string>;
  stopped?: string | null;
  username?: string;
  key?: string;
  hash?: string;
  problem?: string;
  title?: string;
  count?: number;
  fails?: number;
  max?: number;
  duplicate?: boolean;
  seat?: string;
  id?: number;
};

// Everything the side panel needs to replay one click.
export type Run = { id: string; request: string; status: number; ms: number; tried: string[]; steps: Step[] };

// What the browser held before the click, so the panel can show it changing.
export type ShownRun = Run & { heldBefore: LoginKind | null };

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
  // The load balancer lists the address of every server it tried.
  const tried = (res.headers.get("X-Tried") ?? "").split(", ").filter(Boolean);
  const run = { id, request: `${method} ${path}`, status: res.status, ms, tried, steps };
  return res.ok
    ? { data: json as T, run }
    : { error: json?.error ?? "The site is not responding. Try again.", run };
}

export async function rushStats(run: string): Promise<RushStats> {
  const res = await fetch(`/api/rush/${run}`);
  if (!res.ok) throw new Error(`Rush numbers failed with ${res.status}`);
  return res.json();
}

export async function stoppedServer(): Promise<string | null> {
  const res = await fetch("/api/servers");
  return res.ok ? (await res.json()).stopped : null;
}

export async function switchServer(name: string, on: boolean): Promise<string | null> {
  const res = await fetch(`/api/servers/${name}/${on ? "start" : "stop"}`, { method: "POST" });
  if (!res.ok) throw new Error(`Switching ${name} failed with ${res.status}`);
  return (await res.json()).stopped;
}

export async function currentUser(): Promise<User | null> {
  const res = await fetch("/api/me");
  return res.ok ? (await res.json()).user : null;
}
