import type { ReactNode } from "react";
import { leagueFor } from "@/lib/game";

export type LeagueBadgeState = "reached" | "passed" | "next" | "later";

const SHIELD = "M24 4.5 C31 4.5 36.5 6 40 8.2 C41.6 9.3 42 11 42 13 V28 C42 42 34 53.5 24 53.5 C14 53.5 6 42 6 28 V13 C6 11 6.4 9.3 8 8.2 C11.5 6 17 4.5 24 4.5 Z";
/** The shield split down the middle, for a lit left face and a shaded right face. */
const SHIELD_LEFT = "M24 4.5 C17 4.5 11.5 6 8 8.2 C6.4 9.3 6 11 6 13 V28 C6 42 14 53.5 24 53.5 Z";
const SHIELD_RIGHT = "M24 4.5 C31 4.5 36.5 6 40 8.2 C41.6 9.3 42 11 42 13 V28 C42 42 34 53.5 24 53.5 Z";
/** Below this size the fine detail turns to noise, so small badges stay flat. */
const DETAIL_FROM = 28;

const SHADE = "rgba(0,0,0,.16)";
const SHINE = "rgba(255,255,255,.55)";

const LEAVES: [number, number, number][] = [
  [14, 24, -20],
  [14, 29, -8],
  [15.5, 34, 12],
  [19, 38.5, 32],
];

function Laurel({ fill, detail }: { fill: string; detail: boolean }) {
  return (
    <g fill={fill}>
      {detail && (
        <g fill="none" stroke={fill} strokeWidth=".8" strokeLinecap="round">
          <path d="M22.5 41.5 Q15.5 37.5 14.6 21.5" />
          <path d="M25.5 41.5 Q32.5 37.5 33.4 21.5" />
        </g>
      )}
      {LEAVES.map(([x, y, r]) => (
        <g key={`${x}-${y}`}>
          <ellipse cx={x} cy={y} rx="1.7" ry="3.4" transform={`rotate(${r} ${x} ${y})`} />
          <ellipse cx={48 - x} cy={y} rx="1.7" ry="3.4" transform={`rotate(${-r} ${48 - x} ${y})`} />
          {detail && (
            <g stroke={SHADE} strokeWidth=".45" strokeLinecap="round">
              <path d={`M${x} ${y - 2.6} V${y + 2.6}`} transform={`rotate(${r} ${x} ${y})`} />
              <path d={`M${48 - x} ${y - 2.6} V${y + 2.6}`} transform={`rotate(${-r} ${48 - x} ${y})`} />
            </g>
          )}
        </g>
      ))}
    </g>
  );
}

function starPoints(cx: number, cy: number, r: number): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
  }
  return pts;
}

const pts = (p: [number, number][]) => p.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

/** A star; with detail, each arm is split into a lit and a shaded half so it reads as cut metal. */
function Star({ cx, cy, r, fill, detail }: { cx: number; cy: number; r: number; fill: string; detail: boolean }) {
  const p = starPoints(cx, cy, r);
  return (
    <g>
      <polygon points={pts(p)} fill={fill} />
      {detail && (
        <g fill={SHADE}>
          {[0, 2, 4, 6, 8].map((i) => (
            <polygon key={i} points={pts([[cx, cy], p[i], p[(i + 1) % 10]])} />
          ))}
        </g>
      )}
    </g>
  );
}

/** A four-point glint. */
function Glint({ x, y, r, fill = "#fff" }: { x: number; y: number; r: number; fill?: string }) {
  return <path d={`M${x} ${y - r} Q${x} ${y} ${x + r} ${y} Q${x} ${y} ${x} ${y + r} Q${x} ${y} ${x - r} ${y} Q${x} ${y} ${x} ${y - r} Z`} fill={fill} />;
}

type FaceDraw = (c: { main: string; light: string; edge: string }, detail: boolean) => ReactNode;

const FACES: Record<string, FaceDraw> = {
  bronze: ({ main, light }, detail) => (
    <g>
      <circle cx="24" cy="27" r="6.5" fill={light} />
      <circle cx="24" cy="27" r="4" fill={main} />
      {detail && (
        <g>
          <path d="M19.6 24.4 A5.2 5.2 0 0 1 26.4 22.2" fill="none" stroke={SHINE} strokeWidth=".8" strokeLinecap="round" />
          <path d="M20.6 28.6 A4 4 0 0 0 27.6 29" fill="none" stroke={SHADE} strokeWidth=".8" strokeLinecap="round" />
          <circle cx="22.6" cy="25.6" r=".9" fill={SHINE} />
        </g>
      )}
    </g>
  ),
  silver: ({ light }, detail) => (
    <g>
      {detail && <rect x="12" y="27.2" width="24" height="1.6" rx=".8" fill={SHADE} />}
      <rect x="12" y="22" width="24" height="6" rx="1.5" fill={light} />
      {detail && (
        <g>
          <path d="M13.5 23.3 H34.5" stroke="#fff" strokeOpacity=".7" strokeWidth=".7" strokeLinecap="round" />
          <circle cx="14.6" cy="25" r=".75" fill={SHADE} />
          <circle cx="33.4" cy="25" r=".75" fill={SHADE} />
        </g>
      )}
    </g>
  ),
  gold: ({ light }, detail) => (
    <g>
      <polygon points="24,17 31,27 24,38 17,27" fill={light} />
      {detail && (
        <g>
          <polygon points="24,17 31,27 24,38" fill={SHADE} />
          <path d="M17 27 H31" stroke="rgba(0,0,0,.18)" strokeWidth=".6" />
          <path d="M20.6 22.5 L24 18.2" stroke="#fff" strokeOpacity=".8" strokeWidth=".8" strokeLinecap="round" />
        </g>
      )}
    </g>
  ),
  crystal: ({ light, edge }, detail) => (
    <g>
      <polygon points="24,15 33,24 24,39 15,24" fill={light} />
      {detail && <polygon points="24,15 28,24 24,39 33,24" fill="rgba(60,40,140,.14)" />}
      <path d="M15 24 H33 M24 15 L20 24 L24 39 M24 15 L28 24 L24 39" fill="none" stroke={edge} strokeWidth="1" strokeLinejoin="round" opacity=".55" />
      {detail && (
        <g>
          <path d="M17.6 22.4 L21.4 17.6" stroke="#fff" strokeOpacity=".85" strokeWidth=".8" strokeLinecap="round" />
          <Glint x={33.5} y={16.5} r={2.6} />
          <Glint x={14.2} y={34} r={1.4} fill="rgba(255,255,255,.8)" />
        </g>
      )}
    </g>
  ),
  master: ({ light }, detail) => <Star cx={24} cy={27} r={11} fill={light} detail={detail} />,
  champion: (_c, detail) => (
    <g>
      <path d="M15 35 V22 L20 28 L24 20 L28 28 L33 22 V35 Z" fill="#ffd84d" />
      {detail && (
        <g>
          <path d="M24 20 L28 28 L33 22 V35 H24 Z" fill="rgba(160,90,0,.2)" />
          <rect x="15" y="31.6" width="18" height="2.2" fill="rgba(160,90,0,.32)" />
          <circle cx="15" cy="21.6" r="1.3" fill="#ffe680" />
          <circle cx="24" cy="19.4" r="1.4" fill="#ffe680" />
          <circle cx="33" cy="21.6" r="1.3" fill="#ffe680" />
          <circle cx="24" cy="29.2" r="1.5" fill="#e23b48" />
          <circle cx="23.6" cy="28.8" r=".45" fill="#fff" opacity=".9" />
          <circle cx="19" cy="29.8" r=".9" fill="#fff" opacity=".85" />
          <circle cx="29" cy="29.8" r=".9" fill="#fff" opacity=".85" />
        </g>
      )}
    </g>
  ),
  titan: ({ light }, detail) => (
    <g>
      <Laurel fill={light} detail={detail} />
      <rect x="21" y="19" width="6" height="17" rx="1.5" fill={light} />
      {detail && (
        <g>
          <rect x="19.6" y="18" width="8.8" height="2.2" rx=".8" fill={light} />
          <rect x="19.6" y="34.6" width="8.8" height="2.2" rx=".8" fill={light} />
          <path d="M23 21 V34 M25 21 V34" stroke={SHADE} strokeWidth=".55" />
          <rect x="25.6" y="20.2" width="1.4" height="14.4" fill={SHADE} />
        </g>
      )}
    </g>
  ),
  legend: (_c, detail) => (
    <g>
      <Laurel fill="#f5c000" detail={detail} />
      <Star cx={24} cy={27} r={9} fill="#f5c000" detail={detail} />
      {detail && (
        <g>
          <Glint x={33} y={15.5} r={2.2} fill="#ffe680" />
          <Glint x={34.5} y={37} r={1.4} fill="rgba(255,230,128,.85)" />
          <circle cx="24" cy="44.5" r=".8" fill="#ffe680" />
        </g>
      )}
    </g>
  ),
};

function Wings({ fill, light, detail }: { fill: string; light: string; detail: boolean }) {
  return (
    <g>
      <g fill={fill}>
        <path d="M6.5 15 C3 13.5 0 13 -2 12.5 C-.5 16 0 18 -.2 21 C0 23 -1 24.5 -2 26 C1 26 4 26.5 6.5 27 Z" />
        <path d="M41.5 15 C45 13.5 48 13 50 12.5 C48.5 16 48 18 48.2 21 C48 23 49 24.5 50 26 C47 26 44 26.5 41.5 27 Z" />
      </g>
      {detail && (
        <g fill="none" stroke={light} strokeWidth=".6" strokeLinecap="round" opacity=".7">
          <path d="M5.8 18.5 L0 16 M5.8 21.5 L1 21 M5.8 24.5 L.2 24.8" />
          <path d="M42.2 18.5 L48 16 M42.2 21.5 L47 21 M42.2 24.5 L47.8 24.8" />
        </g>
      )}
    </g>
  );
}

/** Rivets on the rim of the metal leagues. */
const RIVETED = new Set(["bronze", "silver", "gold", "master", "champion"]);

export function LeagueBadge({
  level,
  size = 34,
  showTier = true,
  state = "reached",
  decorative = false,
}: {
  level: number;
  size?: number;
  showTier?: boolean;
  state?: LeagueBadgeState;
  decorative?: boolean;
}) {
  const L = leagueFor(level);
  const id = L.league;
  const main = `var(--lg-${id})`;
  const edge = `var(--lg-${id}-edge)`;
  const light = `var(--lg-${id}-light)`;
  const detail = size >= DETAIL_FROM;
  const pips = showTier && L.tier > 0 ? L.tier : 0;
  const h = pips ? 63 : 57;
  return (
    <span className="lg-badge" data-state={state} style={{ width: size }} {...(decorative ? { "aria-hidden": true } : { role: "img", "aria-label": L.name })}>
      <svg viewBox={`-4 0 56 ${h}`} focusable="false">
        {id === "gold" && <Wings fill={edge} light={light} detail={detail} />}
        <path d={SHIELD} fill={edge} />
        {detail && <path d="M9.5 9.6 C14 7.2 19 6.2 24 6.2 C29 6.2 34 7.2 38.5 9.6" fill="none" stroke="rgba(255,255,255,.35)" strokeWidth=".7" strokeLinecap="round" />}
        {detail && RIVETED.has(id) && (
          <g fill={light}>
            <circle cx="6.9" cy="14" r=".6" />
            <circle cx="41.1" cy="14" r=".6" />
            <circle cx="6.7" cy="28" r=".55" />
            <circle cx="41.3" cy="28" r=".55" />
          </g>
        )}
        <g transform="translate(24 28) scale(.93) translate(-24 -28)">
          <path d={SHIELD} fill={main} />
          {detail && (
            <g>
              <path d={SHIELD_LEFT} fill="rgba(255,255,255,.1)" />
              <path d={SHIELD_RIGHT} fill="rgba(0,0,0,.1)" />
              <path d={SHIELD} fill="none" stroke="rgba(0,0,0,.18)" strokeWidth=".5" />
              <path d="M24 6.5 V52" stroke="rgba(255,255,255,.14)" strokeWidth=".6" />
              <ellipse cx="13" cy="16" rx="2.6" ry="1.1" transform="rotate(-28 13 16)" fill="rgba(255,255,255,.4)" />
            </g>
          )}
          <path d="M8.5 11 C13.5 8.4 19 7.6 24 7.6 C29 7.6 34.5 8.4 39.5 11" fill="none" stroke={light} strokeWidth="1" strokeLinecap="round" opacity=".85" />
          {FACES[id]?.({ main, light, edge }, detail) ?? null}
        </g>
        {Array.from({ length: pips }).map((_, i) => (
          <rect key={i} x={24 - (pips * 8 - 2) / 2 + i * 8} y="56.5" width="5" height="2.4" rx="1.2" fill={edge} />
        ))}
      </svg>
    </span>
  );
}
