import type { ReactNode } from "react";

// A drawn poster for each event. Every one uses the same 400 x 300 canvas and crops to fit.
const POSTERS: Record<string, { sky: [string, string]; art: ReactNode }> = {
  "Paper Lanterns": {
    sky: ["#17324f", "#d9604a"],
    art: (
      <>
        <path d="M0 236C70 206 130 226 200 214S340 190 400 220V300H0Z" fill="#7a3245" />
        <path d="M0 262C90 240 180 268 260 250S360 246 400 254V300H0Z" fill="#3a1b33" />
        <Lantern x={206} y={104} s={1.5} /><Lantern x={92} y={72} s={0.85} /><Lantern x={322} y={62} s={0.95} />
        <Lantern x={36} y={158} s={0.6} /><Lantern x={366} y={166} s={0.65} /><Lantern x={136} y={184} s={0.5} /><Lantern x={272} y={26} s={0.42} />
      </>
    ),
  },
  "Midnight Brass Band": {
    sky: ["#123c3a", "#1d5b52"],
    art: (
      <>
        <circle cx="290" cy="130" r="118" fill="#f0b63c" />
        <circle cx="290" cy="130" r="92" fill="#c9832a" />
        <circle cx="290" cy="130" r="60" fill="#8a4f1c" />
        <circle cx="290" cy="130" r="28" fill="#3f2411" />
        <path d="M206 48A118 118 0 0 1 330 19" stroke="#ffe3a0" strokeWidth="9" fill="none" strokeLinecap="round" />
        <path d="M-20 226H150C214 226 206 150 262 138" stroke="#e0a034" strokeWidth="24" fill="none" />
        <path d="M-20 219H150C200 219 200 150 252 132" stroke="#ffe3a0" strokeWidth="5" fill="none" />
        {[44, 84, 124].map((x) => (
          <g key={x}><rect x={x} y="152" width="24" height="112" rx="8" fill="#c9832a" /><rect x={x + 4} y="156" width="6" height="100" rx="3" fill="#ffd67a" /><rect x={x - 2} y="138" width="28" height="12" rx="6" fill="#ffe3a0" /></g>
        ))}
      </>
    ),
  },
  "The Lighthouse Keeper": {
    sky: ["#f3c9a5", "#e58a6b"],
    art: (
      <>
        <path d="M268 74L-20 10V128Z" fill="#fff3cf" opacity=".75" />
        <circle cx="86" cy="206" r="44" fill="#fbe7c4" />
        <path d="M0 214H400V300H0Z" fill="#2f6f82" />
        <path d="M0 236C50 226 90 246 140 236S240 228 290 238S360 232 400 238V300H0Z" fill="#1f5063" />
        <path d="M196 300C206 244 246 226 290 226S380 246 400 262V300Z" fill="#33293a" />
        <path d="M250 232L259 98H301L310 232Z" fill="#fff" />
        <path d="M255 158L257.500 122H302.500L305 158ZM251 218L253 186H307L309 218Z" fill="#cf3d34" />
        <path d="M282 98H301L310 232H288Z" fill="#33293a" opacity=".18" />
        <rect x="252" y="90" width="56" height="9" fill="#33293a" /><rect x="263" y="58" width="34" height="32" fill="#ffd970" />
        <path d="M256 58L280 34L304 58Z" fill="#cf3d34" />
      </>
    ),
  },
  "Slow Comets": {
    sky: ["#2b2350", "#7d4b86"],
    art: (
      <>
        {[[30, 40], [88, 118], [150, 30], [212, 88], [352, 40], [382, 128], [48, 190], [318, 190], [250, 20], [120, 216]].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={i % 3 ? 1.8 : 3} fill="#fbe9d2" />
        ))}
        <path d="M112 196L330 36L132 216Z" fill="#ffb27a" opacity=".55" /><circle cx="122" cy="206" r="18" fill="#fff0d6" />
        <path d="M252 178L396 84L262 192Z" fill="#8fd6d0" opacity=".6" /><circle cx="257" cy="185" r="10" fill="#e9fffb" />
        <path d="M40 104L132 36L47 112Z" fill="#ff9db0" opacity=".6" /><circle cx="43" cy="108" r="7" fill="#fff" />
        <path d="M-20 300C60 226 340 226 420 300Z" fill="#1b1636" />
      </>
    ),
  },
  "An Evening of Bad Magic": {
    sky: ["#b3263a", "#7c1530"],
    art: (
      <>
        <path d="M200 176L60 -20H340Z" fill="#ff8f6b" opacity=".35" />
        <path d="M0 0H64C58 110 40 200 0 250ZM400 0H336C342 110 360 200 400 250Z" fill="#5a0d24" />
        <ellipse cx="200" cy="264" rx="150" ry="20" fill="#4a0a1e" />
        <g transform="rotate(-20 142 108)"><rect x="116" y="70" width="54" height="76" rx="6" fill="#fff8ec" /><path d="M143 92C130 78 118 104 143 122C168 104 156 78 143 92Z" fill="#d2263c" /></g>
        <g transform="rotate(24 262 92)"><rect x="236" y="54" width="54" height="76" rx="6" fill="#fff8ec" /><path d="M263 72L280 92L263 112L246 92Z" fill="#d2263c" /></g>
        <path d="M182 168C168 108 176 64 186 64S202 110 198 168ZM204 168C206 112 218 78 228 84S228 132 218 168Z" fill="#fff8ec" />
        <path d="M150 170H250L238 262H162Z" fill="#221420" /><path d="M153 192H247L245 210H155Z" fill="#f0b63c" />
        <ellipse cx="200" cy="170" rx="76" ry="13" fill="#38222f" /><ellipse cx="200" cy="169" rx="48" ry="7" fill="#120a10" />
      </>
    ),
  },
  "Copper & Pine": {
    sky: ["#f6dcae", "#e9a467"],
    art: (
      <>
        <circle cx="206" cy="128" r="80" fill="#c65f32" />
        <path d="M0 212C80 160 150 196 214 176S340 150 400 190V300H0Z" fill="#7d8f6b" />
        <Pine x={62} y={270} s={1.25} c="#2f5a49" /><Pine x={334} y={276} s={1.45} c="#2f5a49" />
        <Pine x={130} y={286} s={0.95} c="#1e4238" /><Pine x={268} y={290} s={0.85} c="#1e4238" /><Pine x={394} y={296} s={1.1} c="#1e4238" /><Pine x={4} y={298} s={1.1} c="#1e4238" />
        <path d="M0 280C110 262 290 268 400 284V300H0Z" fill="#17322c" />
      </>
    ),
  },
};

function Lantern({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <circle r="54" fill="#ffb14a" opacity=".16" />
      <path d="M-26 -28C-34 -6 -28 18 -18 30H18C28 18 34 -6 26 -28C14 -38 -14 -38 -26 -28Z" fill="#ffb14a" />
      <path d="M4 -35C18 -34 24 -30 26 -28C34 -6 28 18 18 30H4C16 10 16 -14 4 -35Z" fill="#ee7a37" />
      <path d="M-10 30C-12 14 0 4 0 -4C8 6 12 16 10 30Z" fill="#fff2c4" />
      <rect x="-19" y="29" width="38" height="5" rx="2" fill="#7a3245" />
    </g>
  );
}

function Pine({ x, y, s, c }: { x: number; y: number; s: number; c: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} fill={c}>
      <rect x="-5" y="-14" width="10" height="20" />
      <path d="M0 -136L26 -92H14L38 -52H22L48 -10H-48L-22 -52H-38L-14 -92H-26Z" />
    </g>
  );
}

export function Poster({ title }: { title: string }) {
  const { sky, art } = POSTERS[title] ?? { sky: ["#445", "#889"] as [string, string], art: null };
  const id = `sky-${title.replace(/\W/g, "")}`;
  return (
    <svg className="art" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <linearGradient id={id} x2="0" y2="1"><stop stopColor={sky[0]} /><stop offset="1" stopColor={sky[1]} /></linearGradient>
      <rect width="400" height="300" fill={`url(#${id})`} />
      {art}
    </svg>
  );
}
