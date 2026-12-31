import { copyTitle, LB, SERVERS, SLOT, slotX } from "./layout";
import { tips } from "./tips";

type Props = {
  onClick?: () => void;
  active: boolean;
  note: string;
  counts: Record<string, number>;
  picked?: string; // where the pointer rests
  chosen?: string; // the server that gets this request
  failed?: string; // tried, but no answer
  stopped?: string | null;
};

// The load balancer opened up: its list of servers, whose turn it is, and what each has handled.
export function LoadBalancer({ onClick, active, note, counts, picked, chosen, failed, stopped }: Props) {
  const most = Math.max(1, ...SERVERS.map((name) => counts[name] ?? 0));
  return (
    <g className={`machine${active ? " on" : ""}`} transform={`translate(${LB.x} ${LB.y})`} onClick={onClick} data-tip={tips.lb}>
      <rect width={LB.width} height={LB.height} rx="12" />
      <text x="16" y="28" className="name">Nginx load balancer</text>
      <text x={LB.width - 16} y="28" className="kind">{note}</text>
      {SERVERS.map((name, i) => {
        const out = name === stopped || name === failed;
        const state = name === failed ? " failed" : name === chosen ? " chosen" : "";
        return (
          <g key={name} className={`slot${state}`} transform={`translate(${slotX(i)} ${SLOT.y})`}>
            <rect width={SLOT.width} height={SLOT.height} rx="8" />
            <text x="12" y="25" className="name">{copyTitle(name)}</text>
            <text x={SLOT.width - 12} y="25" className="kind">{out ? "no answer" : (counts[name] ?? 0)}</text>
            <rect className="track" x="12" y="40" width={SLOT.width - 24} height="8" rx="4" />
            <rect className="bar" x="12" y="40" height="8" rx="4" style={{ width: ((counts[name] ?? 0) / most) * (SLOT.width - 24) }} />
          </g>
        );
      })}
      {picked && (
        <path
          className="pointer"
          d="M-11 -9H11L0 7Z"
          style={{ transform: `translate(${slotX(SERVERS.indexOf(picked)) + SLOT.width / 2}px, ${SLOT.y - 3}px)` }}
        />
      )}
    </g>
  );
}
