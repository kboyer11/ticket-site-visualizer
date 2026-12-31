import { useEffect, useRef, useState } from "react";
import { RUSH } from "./explanations";
import { ExplainButton, Explained, useExplain } from "./Explain";
import { copyTitle, GROUP, LB, SERVER, serverBoxes, slotCenter, STORE_Y } from "./layout";
import { LoadBalancer } from "./LoadBalancer";
import { ServerSwitches } from "./ServerSwitches";
import { type Rush, type RushStats, rushStats } from "./api";

const POLL_MS = 250;
const MAX_FAILS = 8;
const BOXES = serverBoxes();
const EMPTY: RushStats = { done: false, servers: {}, sold: 0, refused: 0, failed: 0, inFlight: 0, averageMs: 0, elapsedMs: 0, soldSeats: [] };

type Props = {
  rush: Rush;
  stopped: string | null;
  onStopped: (stopped: string | null) => void;
};

// Follows a simulated crowd. Every dot is a request the servers really answered.
export function RushView({ rush, stopped, onStopped }: Props) {
  const [stats, setStats] = useState(EMPTY);
  const [rates, setRates] = useState<Record<string, number>>({});
  const [lost, setLost] = useState(false);
  const { more, toggle } = useExplain();
  const dots = useRef<SVGGElement>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    let before = EMPTY;
    let fails = 0;
    setStats(EMPTY);
    setRates({});
    setLost(false);
    async function poll() {
      try {
        const now = await rushStats(rush.run);
        if (stopped) return;
        fails = 0;
        if (dots.current) sendDots(dots.current, before, now);
        const seconds = (now.elapsedMs - before.elapsedMs) / 1000;
        const perSecond = (name: string) => ((now.servers[name] ?? 0) - (before.servers[name] ?? 0)) / seconds;
        setRates(now.done || seconds <= 0 ? {} : Object.fromEntries(BOXES.map(({ name }) => [name, Math.round(perSecond(name))])));
        before = now;
        setStats(now);
        if (now.done) return;
      } catch {
        if (++fails >= MAX_FAILS && !stopped) return setLost(true);
      }
      if (!stopped) timer = setTimeout(poll, POLL_MS);
    }
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [rush.run]);

  const answered = stats.sold + stats.refused;
  const sold = new Set(stats.soldSeats);
  const title = lost
    ? "Lost touch with the servers"
    : stats.done
      ? `${rush.buyers} buyers, and no seat sold twice`
      : `${rush.buyers} buyers want ${rush.seats} seats`;

  return (
    <div className="rush">
      <svg viewBox="0 0 600 632" className="machines" role="img" aria-label={title}>
        <rect {...GROUP} rx="14" className="group" />
        <g className="wires">
          <path d={`M300 62V${LB.y}`} />
          {BOXES.map((box, i) => (
            <path key={box.name} className={box.name === stopped ? "cut" : "live"} d={`M${slotCenter(i)} ${LB.y + LB.height}L${box.center} ${SERVER.y}M${box.center} ${SERVER.y + SERVER.height}L300 ${STORE_Y}`} />
          ))}
        </g>
        <text x="24" y="244" className="group-name">The site's API: one program, three identical copies</text>
        {Array.from({ length: 24 }, (_, i) => (
          <g key={i} className="person" transform={`translate(${36 + (i % 12) * 48} ${8 + Math.floor(i / 12) * 32})`}>
            <circle r="6" /><path d="M-10 19C-10 5 10 5 10 19Z" />
          </g>
        ))}
        <LoadBalancer active={!stats.done} note={`${stats.inFlight} in progress`} counts={stats.servers} stopped={stopped} />
        {BOXES.map(({ name, x, width }) => {
          const off = name === stopped;
          return (
            <g key={name} className={`machine server${off ? " off" : ""}`} style={{ transform: `translate(${x}px, ${SERVER.y}px)` }}>
              <rect width={width} height={SERVER.height} rx="10" />
              <text x="14" y="28" className="name">{copyTitle(name)}</text>
              <circle cx={width - 20} cy="23" r="5" className={off ? "light dead" : "light busy"} />
              {off ? (
                <text x={width / 2} y="86" className="middle">Stopped</text>
              ) : (
                <>
                  <text x={width / 2} y="96" className="count">{stats.done ? (stats.servers[name] ?? 0) : (rates[name] ?? 0)}</text>
                  <text x={width / 2} y="122" className="middle">{stats.done ? "requests" : "requests a second"}</text>
                </>
              )}
            </g>
          );
        })}
        <g className="machine" transform={`translate(100 ${STORE_Y})`}>
          <path className="body" d="M0 18C0 8 90 0 200 0S400 8 400 18V166C400 176 310 184 200 184S0 176 0 166Z" />
          <path className="line" d="M0 18C0 28 90 36 200 36S400 28 400 18" />
          <text x="20" y="62" className="name">PostgreSQL 17</text>
          <text x="380" y="62" className="kind">{stats.sold} of {rush.seats} sold</text>
          {Array.from({ length: rush.seats }, (_, i) => (
            <rect key={i} className={`seat${sold.has(i + 1) ? " sold" : ""}`} x={20 + (i % 10) * 36.5} y={76 + Math.floor(i / 10) * 23} width="31" height="17" rx="4" />
          ))}
        </g>
        <g ref={dots} />
      </svg>
      <div className={`story${more ? " more" : ""}`} aria-live="polite">
        <ExplainButton more={more} toggle={toggle} />
        <h2>{title}</h2>
        <p>
          {stats.done
            ? "Everyone who came too late was refused by one database rule: a seat can only be sold once."
            : "Nginx deals them out in turn, and stopping a copy of the API doesn't stop the sale. Each copy checks the buyer's session, then tries to save the ticket."}
        </p>
        {more && <Explained {...RUSH} />}
        <pre>PRIMARY KEY (run, seat)</pre>
      </div>
      <dl className="numbers">
        <div><dt>answered</dt><dd>{answered}</dd></div>
        <div><dt>refused</dt><dd>{stats.refused}</dd></div>
        <div><dt>errors</dt><dd>{stats.failed}</dd></div>
        <div><dt>ms average</dt><dd>{stats.averageMs}</dd></div>
      </dl>
      <ServerSwitches stopped={stopped} onChange={onStopped} />
    </div>
  );
}

// One dot for each request answered since the last look. Green ones got a seat.
function sendDots(group: SVGGElement, before: RushStats, now: RushStats): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let sold = now.sold - before.sold;
  for (const [index, { name, center }] of BOXES.entries()) {
    const answered = (now.servers[name] ?? 0) - (before.servers[name] ?? 0);
    for (let i = 0; i < answered; i++) {
      const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      const won = sold-- > 0;
      dot.setAttribute("r", won ? "7" : "5");
      dot.setAttribute("class", won ? "dot sold" : "dot");
      group.append(dot);
      const start = 36 + Math.floor(Math.random() * 12) * 48;
      const path = [[start, 48], [300, LB.y + 14], [slotCenter(index), LB.y + 76], [center, SERVER.y + 75], [300, STORE_Y + 10]].map(([px, py]) => ({ transform: `translate(${px}px, ${py}px)`, opacity: 1 }));
      const end = won ? { transform: `translate(300px, ${STORE_Y + 60}px)`, opacity: 0 } : { transform: `translate(${center}px, ${SERVER.y + 75}px)`, opacity: 0 };
      dot.animate([...path, end], { duration: 1500, delay: Math.random() * POLL_MS, fill: "both" }).onfinish = () => dot.remove();
    }
  }
}
