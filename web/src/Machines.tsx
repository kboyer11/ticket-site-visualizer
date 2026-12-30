import type { Scene } from "./scenes";

type Props = { scenes: Scene[]; index: number; landed: boolean; server: string; loggedIn: boolean };

const SERVERS = [
  { name: "api-1", x: 20 },
  { name: "api-2", x: 215 },
  { name: "api-3", x: 410 },
];

// Draws the machines, and shows the current one doing its part once the packet lands.
export function Machines({ scenes, index, landed, server, loggedIn }: Props) {
  const reached = landed ? index : index - 1;
  const past = scenes.slice(0, reached + 1);
  const now = landed ? scenes[index] : undefined;
  const at = (place: Scene["place"]) => (now?.place === place ? now : undefined);
  const on = (active: unknown) => `machine${active ? " on" : ""}`;
  const chosen = past.some((scene) => scene.kind === "lb.forward");
  const serverX = SERVERS.find((s) => s.name === server)!.x + 85;

  // The cookie appears or goes when the reply gets home, not before.
  const finished = scenes.length > 0 && reached === scenes.length - 1;
  const changesCookie = scenes.some((s) => s.kind === "cookie.set" || s.kind === "cookie.cleared");
  const hasCookie = changesCookie && !finished ? !loggedIn : loggedIn;

  return (
    <>
      <g className="wires">
        <path d="M300 84V120" />
        {SERVERS.map((s) => (
          <path key={s.name} d={`M300 164L${s.x + 85} 210`} className={chosen && s.name === server ? "live" : ""} />
        ))}
        {[160, 440].map((x) => (
          <path key={x} d={`M${serverX} 316L${x} 366`} className={chosen ? "live" : ""} />
        ))}
      </g>

      <g className={on(at("browser"))} transform="translate(170 8)">
        <rect width="260" height="78" rx="10" />
        <path className="line" d="M0 24H260" />
        <circle cx="14" cy="12" r="3.5" /><circle cx="26" cy="12" r="3.5" /><circle cx="38" cy="12" r="3.5" />
        <text x="16" y="57" className="name">Your browser</text>
        {hasCookie && <Cookie />}
      </g>

      <g className={on(at("lb"))} transform="translate(185 120)">
        <rect width="230" height="44" rx="22" />
        <text x="115" y="28" className="name middle">Nginx load balancer</text>
      </g>

      {SERVERS.map((s) => {
        const active = chosen && s.name === server;
        return (
          <g key={s.name} className={on(active && at("server"))} transform={`translate(${s.x} 210)`} opacity={chosen && !active ? 0.45 : 1}>
            <rect width="170" height="106" rx="10" />
            <text x="16" y="28" className="name">{s.name}</text>
            <circle cx="150" cy="23" r="4" className={active ? "light busy" : "light"} />
            {active && at("server") ? <Work scene={at("server")!} /> : <path className="line" d="M16 50H154M16 66H154M16 82H110" />}
          </g>
        );
      })}

      <g className={on(at("redis"))} transform="translate(20 366)">
        <rect width="270" height="184" rx="10" />
        <text x="18" y="32" className="name">Redis 8</text>
        <text x="252" y="32" className="kind">in memory</text>
        <Drawers past={past} now={at("redis")} />
      </g>

      <g className={on(at("db"))} transform="translate(310 366)">
        <path className="body" d="M0 18C0 8 60 0 135 0S270 8 270 18V166C270 176 210 184 135 184S0 176 0 166Z" />
        <path className="line" d="M0 18C0 28 60 36 135 36S270 28 270 18" />
        <text x="18" y="62" className="name">PostgreSQL 17</text>
        <text x="252" y="62" className="kind">on disk</text>
        <Table past={past} now={at("db")} />
      </g>
    </>
  );
}

function Cookie() {
  return (
    <g className="cookie" transform="translate(222 52)">
      <circle r="17" />
      <circle className="chip" cx="-6" cy="-5" r="2.6" /><circle className="chip" cx="5" cy="-7" r="2.2" />
      <circle className="chip" cx="7" cy="4" r="2.8" /><circle className="chip" cx="-4" cy="7" r="2.4" />
    </g>
  );
}

// What the server is doing: checking, hashing, comparing, or baking a cookie.
function Work({ scene }: { scene: Scene }) {
  const hash = scene.step?.hash || "no hash";
  switch (scene.kind) {
    case "password.hashed":
      return (
        <g className="hashing">
          <text x="85" y="62" className="mono middle secret">••••••••</text>
          <g transform="translate(85 74)"><path className="mill" d="M-9 0H9M0 -9V9M-6 -6L6 6M6 -6L-6 6" /></g>
          <text x="85" y="97" className="mono middle result">{hash}</text>
        </g>
      );
    case "password.compared":
      return (
        <g className={scene.ok ? "good" : "bad"}>
          <text x="16" y="57" className="mono typed">{scene.ok ? hash : "different"}</text>
          <text x="16" y="86" className="mono">{hash}</text>
          <Verdict ok={scene.ok} x={136} y={67} />
        </g>
      );
    case "cookie.set":
      return <g transform="translate(-137 20)"><Cookie /></g>;
    case "cookie.cleared":
      return <g transform="translate(-137 20)" className="crumble"><Cookie /></g>;
    default:
      return <g className={scene.ok ? "good" : "bad"}><Verdict ok={scene.ok} x={85} y={68} /></g>;
  }
}

function Verdict({ ok, x, y }: { ok: boolean; x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} className="verdict">
      <circle r="17" />
      <path d={ok ? "M-7 0L-2 6L8 -6" : "M-6 -6L6 6M6 -6L-6 6"} />
    </g>
  );
}

const ROW_HEIGHT = 34;

function Drawers({ past, now }: { past: Scene[]; now?: Scene }) {
  const rows = new Map<string, { label: string; filled: boolean }>();
  for (const { kind, ok, step } of past) {
    if (kind === "cache.read" || kind === "cache.saved") {
      rows.set("cache", { label: nameOf(step?.key), filled: ok });
    } else if (kind === "limit.checked") {
      rows.set("limit", { label: `wrong tries: ${step?.fails}`, filled: true });
    } else if (kind.startsWith("session.") && kind !== "session.none") {
      rows.set("session", { label: step?.username ? `session: ${step.username}` : "session", filled: ok && kind !== "session.deleted" });
    }
  }
  const active = now && (now.kind.startsWith("cache") ? "cache" : now.kind.startsWith("limit") ? "limit" : "session");
  const shown = [...rows];
  return [0, 1, 2].map((i) => {
    const [id, row] = shown[i] ?? [];
    return (
      <g key={i} transform={`translate(16 ${52 + i * 42})`} className={`row${id && id === active ? " hit" : ""}${row?.filled ? " filled" : ""}`}>
        <rect width="238" height={ROW_HEIGHT} rx="6" />
        {row && <text x="12" y="22" className="mono">{row.filled ? row.label : `${row.label} (empty)`}</text>}
      </g>
    );
  });
}

const nameOf = (key = "") => (key === "events:" ? "all events" : key.replace("events:", "search: ").slice(0, 18));

function Table({ past, now }: { past: Scene[]; now?: Scene }) {
  const latest = past.filter((scene) => scene.place === "db").at(-1);
  const step = latest?.step;
  const oneRow = latest !== undefined && !["events.read", "tickets.read", "event.read"].includes(latest.kind);
  const found = step?.count ?? 0;
  const saving = latest?.kind.endsWith(".saved");
  const label = !latest?.ok
    ? step?.seat ? `${step.seat} already sold` : "already exists"
    : step?.seat ? `${step.seat}  ${step.username}` : `${step?.username}  ${step?.hash}`;
  return (
    <g className={`table${now ? " working" : ""}`}>
      <g transform="translate(16 76)">
        {[0, 1, 2, 3].map((i) => {
          const mine = oneRow && i === 3;
          const lit = oneRow ? mine && (saving || found > 0) : i < found;
          return (
            <g key={i} transform={`translate(0 ${i * 22})`} className={`row${lit ? " filled" : ""}${mine && saving ? (latest?.ok ? " added" : " denied") : ""}`}>
              <rect width="238" height="18" rx="4" />
              {mine && lit && saving && <text x="10" y="14" className="mono small">{label}</text>}
            </g>
          );
        })}
        {now && !saving && <rect className="scan" width="238" height="6" rx="3" />}
      </g>
    </g>
  );
}
