import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Run } from "./api";
import { LB, SERVER, SERVERS, serverBoxes, STORE_Y } from "./layout";
import { Machines } from "./Machines";
import { factsFor, type Place, scenesFor } from "./scenes";
import { ServerSwitches } from "./ServerSwitches";
import { useReplay } from "./useReplay";

type Point = [x: number, y: number];
const TRAVEL_MS = 420; // per line crossed

type PanelProps = {
  run: Run | null;
  loggedIn: boolean;
  stopped: string | null;
  onStopped: (stopped: string | null) => void;
};

export function Panel({ run, loggedIn, stopped, onStopped }: PanelProps) {
  const scenes = useMemo(() => (run ? scenesFor(run) : []), [run]);
  const replay = useReplay(run?.id, scenes.length);
  const { index, landed, playing, last } = replay;
  const scene = scenes[index];
  const server = run?.steps.find((step) => step.server)?.server ?? "api-1";

  // Remember who took the last click, so the load balancer's pointer moves on from there.
  const [turn, setTurn] = useState({ id: run?.id, server, before: server });
  if (turn.id !== run?.id) setTurn({ id: run?.id, server, before: turn.server });

  return (
    <aside className="panel" aria-label="What your click does">
      <svg viewBox="0 0 600 628" className="machines" role="img" aria-label={scene?.title ?? "The machines behind the site"}>
        <Machines scenes={scenes} index={index} landed={landed} server={server} before={turn.before} stopped={stopped} loggedIn={loggedIn} />
        {scene && index > 0 && (
          <Packet
            key={`${run?.id}-${index}`}
            from={scenes[index - 1].place}
            to={scene.place}
            server={server}
            label={scene.packet}
            ok={scene.ok || scene.place !== "browser"}
            playing={playing}
            landed={landed}
            onLand={replay.land}
          />
        )}
      </svg>
      {scene && (
        <>
          <div className="story" aria-live="polite">
            <h2 className={landed && !scene.ok && scene.kind !== "cache.read" ? "refused" : ""}>{scene.title}</h2>
            <p>{scene.text}</p>
            <ul className="facts">{factsFor(scene, server).map((fact) => <li key={fact}>{fact}</li>)}</ul>
            {scene.code && <pre>{scene.code}</pre>}
          </div>
          <div className="controls">
            <button type="button" onClick={replay.back} disabled={index === 0} aria-label="Previous step">←</button>
            <button type="button" className="play" onClick={replay.toggle}>
              {last && landed ? "Replay" : playing ? "Pause" : "Play"}
            </button>
            <button type="button" onClick={replay.next} disabled={last} aria-label="Next step">→</button>
            <ol aria-label={`Step ${index + 1} of ${scenes.length}`}>
              {scenes.map((_, i) => (
                <li key={i} className={i <= index ? "done" : ""} />
              ))}
            </ol>
          </div>
        </>
      )}
      <ServerSwitches stopped={stopped} onChange={onStopped} />
    </aside>
  );
}

// The stops between two machines. Everything goes through the server that took the request.
function route(from: Place, to: Place, server: string): Point[] {
  const x = serverBoxes(server)[SERVERS.indexOf(server)].center;
  const at: Record<Place, Point> = {
    browser: [300, 42],
    lb: [300, LB.y + 76],
    server: [x, SERVER.y + 75],
    redis: [155, STORE_Y + 32],
    db: [445, STORE_Y + 32],
  };
  const up: Record<Place, Place | null> = { browser: null, lb: "browser", server: "lb", redis: "server", db: "server" };
  const toTop = (place: Place) => {
    const path: Place[] = [];
    for (let p: Place | null = place; p; p = up[p]) path.push(p);
    return path;
  };
  const a = toTop(from);
  const b = toTop(to);
  const meet = a.find((place) => b.includes(place))!;
  const path = [...a.slice(0, a.indexOf(meet) + 1), ...b.slice(0, b.indexOf(meet)).reverse()];
  return path.map((place) => at[place]);
}

type PacketProps = {
  from: Place;
  to: Place;
  server: string;
  label: string;
  ok: boolean;
  playing: boolean;
  landed: boolean;
  onLand: () => void;
};

function Packet({ from, to, server, label, ok, playing, landed, onLand }: PacketProps) {
  const ref = useRef<SVGGElement>(null);
  const travel = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const points = route(from, to, server);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches || points.length < 2;
    const animation = ref.current!.animate(
      (points.length < 2 ? [points[0], points[0]] : points).map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })),
      { duration: still ? 1 : TRAVEL_MS * points.length, easing: "ease-in-out", fill: "forwards" },
    );
    animation.onfinish = onLand;
    travel.current = animation;
    return () => animation.cancel();
  }, [from, to, server, onLand]);

  // Pausing freezes a packet that is still moving. Stepping by hand still lets it travel.
  const wasPlaying = useRef(playing);
  useLayoutEffect(() => {
    if (wasPlaying.current && !playing && !landed) travel.current?.pause();
    else if (!landed) travel.current?.play();
    wasPlaying.current = playing;
  }, [playing, landed]);

  const width = Math.max(44, label.length * 8.4 + 24);
  return (
    <g ref={ref} className={`packet${ok ? "" : " refused"}${landed ? " landed" : ""}`}>
      <rect x={-width / 2} y={-14} width={width} height={28} rx={14} />
      <text y={5}>{label}</text>
    </g>
  );
}
