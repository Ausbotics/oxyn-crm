import type { ReactNode } from "react";
import { leagueFor } from "@/lib/game";

export type LeagueBadgeState = "reached" | "passed" | "next" | "later";

const SHIELD = "M8 10 Q24 2 40 10 V30 Q40 44 24 52 Q8 44 8 30 Z";
const LEAVES: [number, number, number][] = [
  [14, 24, -20],
  [14, 29, -8],
  [15.5, 34, 12],
  [19, 38.5, 32],
];

function Laurel({ fill }: { fill: string }) {
  return (
    <g fill={fill}>
      {LEAVES.map(([x, y, r]) => (
        <g key={`${x}-${y}`}>
          <ellipse cx={x} cy={y} rx="1.7" ry="3.4" transform={`rotate(${r} ${x} ${y})`} />
          <ellipse cx={48 - x} cy={y} rx="1.7" ry="3.4" transform={`rotate(${-r} ${48 - x} ${y})`} />
        </g>
      ))}
    </g>
  );
}

function star(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
}

type FaceDraw = (light: string, edge: string) => ReactNode;

/** The drawing on the face of each league's shield, by league. A new league is one more entry here. */
const FACES: Record<string, FaceDraw> = {
  silver: (light) => <rect x="12" y="22" width="24" height="6" rx="1.5" fill={light} />,
  gold: (light) => <polygon points="24,17 31,27 24,38 17,27" fill={light} />,
  crystal: (light, edge) => (
    <g>
      <polygon points="24,15 33,24 24,39 15,24" fill={light} />
      <path d="M15 24 H33 M24 15 L20 24 L24 39 M24 15 L28 24 L24 39" fill="none" stroke={edge} strokeWidth="1" strokeLinejoin="round" opacity=".55" />
    </g>
  ),
  master: (light) => <polygon points={star(24, 27, 11)} fill={light} />,
  champion: () => <path d="M15 35 V22 L20 28 L24 20 L28 28 L33 22 V35 Z" fill="#ffd84d" />,
  titan: (light) => (
    <g>
      <Laurel fill={light} />
      <rect x="21" y="19" width="6" height="17" rx="1.5" fill={light} />
    </g>
  ),
  legend: () => (
    <g>
      <Laurel fill="#f5c000" />
      <polygon points={star(24, 27, 9)} fill="#f5c000" />
    </g>
  ),
};

/** The face of a league's shield. Everything is flat, in the league's own tones. */
function Face({ id }: { id: string }) {
  return <>{FACES[id]?.(`var(--lg-${id}-light)`, `var(--lg-${id}-edge)`) ?? null}</>;
}

/** Little wings that stick out of the Gold shield. */
function Wings({ fill }: { fill: string }) {
  return (
    <g fill={fill}>
      <path d="M8 16 L-1 12 L1 21 L-1 26 L8 27 Z" />
      <path d="M40 16 L49 12 L47 21 L49 26 L40 27 Z" />
    </g>
  );
}

/**
 * One league's badge, drawn in flat tones that get grander as you climb. Give it a level (1 to 20 and beyond) and it
 * picks the league and tier. `showTier` adds the little bars under the shield: three for III, two for II, one for I.
 * `state` greys it out for a league you have not reached yet.
 */
export function LeagueBadge({
  level,
  size = 40,
  showTier = true,
  state = "reached",
  decorative = false,
}: {
  level: number;
  /** Width in pixels. */
  size?: number;
  showTier?: boolean;
  state?: LeagueBadgeState;
  /** Set when the words next to the badge already name it. */
  decorative?: boolean;
}) {
  const L = leagueFor(level);
  const id = L.league;
  const main = `var(--lg-${id})`;
  const edge = `var(--lg-${id}-edge)`;
  const light = `var(--lg-${id}-light)`;
  const pips = showTier && L.tier > 0 ? L.tier : 0;
  const h = pips ? 62 : 56;
  return (
    <span className="lg-badge" data-state={state} style={{ width: size }} {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": L.name })}>
      <svg viewBox={`-4 0 56 ${h}`} focusable="false">
        {id === "gold" && <Wings fill={edge} />}
        <path d={SHIELD} fill={edge} />
        <g transform="translate(24 28) scale(.86) translate(-24 -28)">
          <path d={SHIELD} fill={main} />
          <path d="M9 11.2 Q24 4 39 11.2" fill="none" stroke={light} strokeWidth="1" strokeLinecap="round" opacity=".85" />
          <Face id={id} />
        </g>
        {Array.from({ length: pips }).map((_, i) => (
          <rect key={i} x={24 - (pips * 7 - 2) / 2 + i * 7} y="56" width="5" height="2.4" rx="1.2" fill={edge} />
        ))}
      </svg>
    </span>
  );
}
