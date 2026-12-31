import type { LoginKind } from "./api";
import { tips } from "./tips";

type Props = {
  runId?: string;
  kind: LoginKind;
  busy: boolean;
  onKind: (kind: LoginKind) => void;
};

const KINDS: { kind: LoginKind; label: string; tip: string }[] = [
  { kind: "session", label: "Session", tip: tips.useSession },
  { kind: "jwt", label: "JWT", tip: tips.useJwt },
];

// The title is part of the drawing: its underline runs on through the machines it is about.
export function TitleBar({ runId, kind, busy, onKind }: Props) {
  return (
    <header className="titlebar">
      <h1>Software Architecture, Live</h1>
      <svg viewBox="0 0 400 56" className="blueprint" aria-hidden="true">
        <path className="route" d="M0 28H34M78 28H112M168 28H200V10H222M200 28H222M200 46H222M266 10H288V28H312M266 28H312M266 46H288V28" />
        <rect x="34" y="12" width="44" height="32" rx="5" /><path d="M34 21H78" />
        <rect x="112" y="16" width="56" height="24" rx="12" /><path d="M126 28H152M146 22L153 28L146 34" />
        {[3, 21, 39].map((y) => <g key={y}><rect x="222" y={y} width="44" height="14" rx="4" /><circle cx="257" cy={y + 7} r="2" /></g>)}
        <path d="M312 14C312 6 360 6 360 14V42C360 50 312 50 312 42ZM312 14C312 22 360 22 360 14M312 28C312 36 360 36 360 28" />
        {runId && <circle key={runId} className="pulse" r="6" />}
      </svg>
      <fieldset disabled={busy}>
        <legend>Log in with</legend>
        {KINDS.map((option) => (
          <label key={option.kind} data-tip={option.tip}>
            <input type="radio" name="login-kind" checked={kind === option.kind} onChange={() => onKind(option.kind)} />
            {option.label}
          </label>
        ))}
      </fieldset>
    </header>
  );
}
