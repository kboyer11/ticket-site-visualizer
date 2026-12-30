import { useEffect, useRef, useState } from "react";
import { type Rush, type RushStats, rushStats } from "./api";

const POLL_MS = 250;
const MAX_FAILS = 8;
const SERVERS = [
  { name: "api-1", x: 105 },
  { name: "api-2", x: 300 },
  { name: "api-3", x: 495 },
];
const EMPTY: RushStats = { done: false, servers: {}, sold: 0, refused: 0, failed: 0, averageMs: 0, elapsedMs: 0, soldSeats: [] };

// Follows a simulated crowd. Every dot is a request the servers really answered.
export function RushView({ rush, onAgain }: { rush: Rush; onAgain: () => void }) {
  const [stats, setStats] = useState(EMPTY);
  const [lost, setLost] = useState(false);
  const dots = useRef<SVGGElement>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    let before = EMPTY;
    let fails = 0;
    setStats(EMPTY);
    setLost(false);
    async function poll() {
      try {
        const now = await rushStats(rush.run);
        if (stopped) return;
        fails = 0;
        if (dots.current) sendDots(dots.current, before, now);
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
      <svg viewBox="0 0 600 560" className="machines" role="img" aria-label={title}>
        <g className="wires">
          <path d="M300 74V120" />
          {SERVERS.map((s) => <path key={s.name} className="live" d={`M300 164L${s.x} 210M${s.x} 316L300 366`} />)}
        </g>
        {Array.from({ length: 24 }, (_, i) => (
          <g key={i} className="person" transform={`translate(${36 + (i % 12) * 48} ${18 + Math.floor(i / 12) * 34})`}>
            <circle r="6" /><path d="M-10 19C-10 5 10 5 10 19Z" />
          </g>
        ))}
        <g className="machine" transform="translate(185 120)">
          <rect width="230" height="44" rx="22" />
          <text x="115" y="28" className="name middle">Nginx load balancer</text>
        </g>
        {SERVERS.map((s) => (
          <g key={s.name} className="machine" transform={`translate(${s.x - 85} 210)`}>
            <rect width="170" height="106" rx="10" />
            <text x="16" y="28" className="name">{s.name}</text>
            <text x="85" y="82" className="count">{stats.servers[s.name] ?? 0}</text>
          </g>
        ))}
        <g className="machine" transform="translate(100 366)">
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
      <div className="story" aria-live="polite">
        <h2>{title}</h2>
        <p>
          {stats.done
            ? "Everyone who came too late was refused by one database rule: a seat can only be sold once."
            : "Nginx deals them out in turn. Each server checks the buyer's session, then tries to save the ticket."}
        </p>
        <pre>PRIMARY KEY (run, seat)</pre>
      </div>
      <dl className="numbers">
        <div><dt>answered</dt><dd>{answered}</dd></div>
        <div><dt>refused</dt><dd>{stats.refused}</dd></div>
        <div><dt>errors</dt><dd>{stats.failed}</dd></div>
        <div><dt>ms average</dt><dd>{stats.averageMs}</dd></div>
      </dl>
      <div className="controls">
        <button type="button" onClick={onAgain} disabled={!stats.done && !lost}>Run it again</button>
      </div>
    </div>
  );
}

// One dot for each request answered since the last look. Green ones got a seat.
function sendDots(group: SVGGElement, before: RushStats, now: RushStats): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let sold = now.sold - before.sold;
  for (const { name, x } of SERVERS) {
    const answered = (now.servers[name] ?? 0) - (before.servers[name] ?? 0);
    for (let i = 0; i < answered; i++) {
      const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      const won = sold-- > 0;
      dot.setAttribute("r", won ? "7" : "5");
      dot.setAttribute("class", won ? "dot sold" : "dot");
      group.append(dot);
      const start = 36 + Math.floor(Math.random() * 12) * 48;
      const path = [[start, 60], [300, 142], [x, 262], [300, 376]].map(([px, py]) => ({ transform: `translate(${px}px, ${py}px)`, opacity: 1 }));
      const end = won ? { transform: "translate(300px, 430px)", opacity: 0 } : { transform: `translate(${x}px, 262px)`, opacity: 0 };
      dot.animate([...path, end], { duration: 1500, delay: Math.random() * POLL_MS, fill: "both" }).onfinish = () => dot.remove();
    }
  }
}
