import type { LoginKind } from "./api";
import { copyTitle, GROUP, LB, SERVER, SERVERS, serverBoxes, slotCenter, STORE_Y } from "./layout";
import { LoadBalancer } from "./LoadBalancer";
import { type Scene, STAGES } from "./scenes";
import { tips } from "./tips";

type Props = {
  scenes: Scene[];
  index: number;
  landed: boolean;
  server: string;
  before: string; // the server that took the previous click
  stopped: string | null;
  held: LoginKind | null; // what the browser holds now
  heldBefore: LoginKind | null;
  onStep: (index: number) => void;
};

// Draws the machines, and shows the current one doing its part once the packet lands.
export function Machines({ scenes, index, landed, server, before, stopped, held, heldBefore, onStep }: Props) {
  const reached = landed ? index : index - 1;
  const past = scenes.slice(0, reached + 1);
  const now = landed ? scenes[index] : undefined;
  const at = (place: Scene["place"]) => (now?.place === place ? now : undefined);
  const on = (active: unknown) => `machine${active ? " on" : ""}`;
  const forward = scenes.find((scene) => scene.kind === "lb.forward");
  const chosen = past.some((scene) => scene.kind === "lb.forward") ? server : undefined;
  const boxes = serverBoxes(chosen);
  const from = boxes[SERVERS.indexOf(server)].center;

  // The cookie appears or goes when the reply gets home, not before.
  const finished = scenes.length > 0 && reached === scenes.length - 1;
  const changesCookie = scenes.some((s) => s.kind === "cookie.set" || s.kind === "cookie.cleared");
  const shown = changesCookie && !finished ? heldBefore : held;

  // Clicking a machine goes to the next thing it does.
  const visit = (place: Scene["place"]) => () => {
    const later = scenes.findIndex((scene, i) => i > index && scene.place === place);
    const step = later >= 0 ? later : scenes.findIndex((scene) => scene.place === place);
    if (step >= 0) onStep(step);
  };

  return (
    <>
      <rect {...GROUP} rx="14" className="group" />
      <g className="wires">
        <path d={`M300 66V${LB.y}`} />
        {boxes.map((box, i) => (
          <path key={box.name} d={`M${slotCenter(i)} ${LB.y + LB.height}L${box.center} ${SERVER.y}`} className={box.name === chosen ? "live" : box.name === stopped ? "cut" : ""} />
        ))}
        {[155, 445].map((x) => (
          <path key={x} d={`M${from} ${SERVER.y + SERVER.height}L${x} ${STORE_Y}`} className={chosen ? "live" : ""} />
        ))}
      </g>

      <text x="24" y="244" className="group-name">The site's API: one program, three identical copies</text>

      <g className={on(at("browser"))} onClick={visit("browser")} data-tip={tips.browser} transform="translate(170 6)">
        <rect width="260" height="60" rx="10" />
        <path className="line" d="M0 18H260" />
        <circle cx="13" cy="9" r="3" /><circle cx="24" cy="9" r="3" /><circle cx="35" cy="9" r="3" />
        <text x="16" y="45" className="name">Your browser</text>
        {shown && <g transform="translate(6 -12)">{shown === "jwt" ? <Token /> : <Cookie />}</g>}
      </g>

      <LoadBalancer
        onClick={visit("lb")}
        active={Boolean(at("lb"))}
        note="round robin"
        counts={forward?.step?.handled ?? {}}
        picked={chosen ?? before}
        chosen={chosen}
        failed={chosen && forward?.failed}
        stopped={stopped}
      />

      {boxes.map(({ name, x, width }) => {
        const open = name === chosen;
        const off = name === stopped && !open;
        return (
          <g key={name} className={`${on(open && at("server"))} server${off ? " off" : ""}${chosen && !open ? " idle" : ""}`} style={{ transform: `translate(${x}px, ${SERVER.y}px)` }} onClick={open ? visit("server") : undefined} data-tip={tips.api}>
            <rect height={SERVER.height} rx="10" style={{ width }} />
            <text x="14" y="28" className="name">{copyTitle(name)}</text>
            <circle cx={width - 20} cy="23" r="5" className={off ? "light dead" : "light busy"} />
            {off && <text x={width / 2} y="86" className="middle">Stopped</text>}
            {open && <Inside scenes={scenes} reached={reached} working={at("server")} onStep={onStep} />}
          </g>
        );
      })}

      <g className={on(at("redis"))} onClick={visit("redis")} data-tip={tips.redis} transform={`translate(20 ${STORE_Y})`}>
        <rect width="270" height="184" rx="10" />
        <text x="18" y="32" className="name">Redis 8</text>
        <text x="252" y="32" className="kind">in memory</text>
        <Drawers past={past} now={at("redis")} />
      </g>

      <g className={on(at("db"))} onClick={visit("db")} data-tip={tips.db} transform={`translate(310 ${STORE_Y})`}>
        <path className="body" d="M0 18C0 8 60 0 135 0S270 8 270 18V166C270 176 210 184 135 184S0 176 0 166Z" />
        <path className="line" d="M0 18C0 28 60 36 135 36S270 28 270 18" />
        <text x="18" y="62" className="name">PostgreSQL 17</text>
        <text x="252" y="62" className="kind">on disk</text>
        <Table past={past} now={at("db")} />
      </g>
    </>
  );
}

// Inside the server: every stage this request goes through, ticked off as it happens.
function Inside({ scenes, reached, working, onStep }: { scenes: Scene[]; reached: number; working?: Scene; onStep: Props["onStep"] }) {
  const stages = scenes.map((scene, i) => ({ scene, i })).filter(({ scene }) => STAGES[scene.kind]);
  return (
    <g className="inside">
      {stages.map(({ scene, i }, row) => {
        const isReply = scene.kind === "reply";
        const failed = !scene.ok && !isReply && scene.kind !== "cache.read";
        const state = i > reached ? "" : failed ? " failed" : i === reached ? " current" : " done";
        return (
          <g key={i} className={`stage${state}`} transform={`translate(22 ${46 + row * 16})`} onClick={(event) => { event.stopPropagation(); onStep(i); }}>
            <rect x="-10" y="-8" width="136" height="16" />
            <circle r="5" />
            <text x="14" y="5">{STAGES[scene.kind]}</text>
          </g>
        );
      })}
      {working && <g transform="translate(130 16)"><Work scene={working} /></g>}
    </g>
  );
}

// A JWT: header, payload, and signature.
function Token() {
  return (
    <g className="cookie" transform="translate(212 52)">
      {["header", "payload", "signature"].map((part, i) => <rect key={part} className={part} x="-24" y={-17 + i * 12} width="48" height="10" rx="3" />)}
    </g>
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
    case "token.signed":
    case "token.checked":
      return (
        <g className={scene.ok ? "good" : "bad"}>
          {["header", "payload", "signature"].map((part, i) => (
            <g key={part} transform={`translate(22 ${34 + i * 26})`} className="part">
              <rect className={part} width="92" height="21" rx="5" /><text x="10" y="15">{part}</text>
            </g>
          ))}
          <Verdict ok={scene.ok} x={136} y={96} />
        </g>
      );
    case "token.kept":
      return <text x="80" y="72" className="middle">no list here</text>;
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
