import type { CSSProperties, ReactNode } from "react";

export type StampState = "earned" | "near" | "none";

export type StampHue = "coral" | "orange" | "sun" | "lime" | "green" | "teal" | "sky" | "blue" | "indigo" | "violet" | "magenta" | "rose";

export const STAMP_HUE: Record<string, StampHue> = {
  "first-email": "sky",
  "first-lead": "violet",
  "sent-10": "green",
  "streak-5": "orange",
  "leads-10": "indigo",
  "sent-50": "teal",
  "streak-10": "coral",
  "sent-100": "magenta",
};

export function stampHue(id: string | undefined): StampHue {
  return (id && Object.prototype.hasOwnProperty.call(STAMP_HUE, id) ? STAMP_HUE[id] : "blue") as StampHue;
}

const C = 24;

const SCALLOPS = 20;
const EDGE_R = 21.1;

const HALF = EDGE_R * Math.sin(Math.PI / SCALLOPS);
const BUMP_R = HALF * 1.75;

function bump(i: number) {
  const mid = -Math.PI / 2 + ((i + 1) / SCALLOPS) * Math.PI * 2;
  const m = EDGE_R * Math.cos(Math.PI / SCALLOPS);
  const off = m - Math.sqrt(BUMP_R * BUMP_R - HALF * HALF);
  return { cx: C + off * Math.cos(mid), cy: C + off * Math.sin(mid), from: mid - Math.asin(HALF / BUMP_R), to: mid + Math.asin(HALF / BUMP_R) };
}

const f = (n: number) => n.toFixed(3);

function bumpArc(i: number, trim: number): string {
  const b = bump(i);
  const span = b.to - b.from;
  const a0 = b.from + span * trim;
  const a1 = b.to - span * trim;
  return `M${f(b.cx + BUMP_R * Math.cos(a0))} ${f(b.cy + BUMP_R * Math.sin(a0))}A${f(BUMP_R)} ${f(BUMP_R)} 0 0 1 ${f(b.cx + BUMP_R * Math.cos(a1))} ${f(b.cy + BUMP_R * Math.sin(a1))}`;
}

const EDGE = (() => {
  let d = "";
  for (let i = 0; i < SCALLOPS; i++) d += bumpArc(i, 0).replace(i === 0 ? "" : /^M[^A]*/, "");
  return d + "Z";
})();

const EDGE_DASHED = Array.from({ length: SCALLOPS }, (_, i) => bumpArc(i, 0.17)).join("");

export const RING_R = 17.4;

function Count({ children, size = 11.5 }: { children: string; size?: number }) {
  return (
    <text className="st-count" x="12" y={21.5} fontSize={size} textAnchor="middle">
      {children}
    </text>
  );
}

function EnvelopeSmall() {
  return (
    <>
      <rect x="4.5" y="3" width="15" height="7.8" rx="1.8" />
      <path d="M5.3 4.2L12 8.1l6.7-3.9" />
    </>
  );
}

function PersonSmall() {
  return (
    <>
      <circle cx="12" cy="5" r="2.5" />
      <path d="M6.6 12a5.4 5.4 0 0 1 10.8 0" />
    </>
  );
}

const DRAWINGS: Record<string, () => ReactNode> = {
  "first-email": () => (
    <>
      <path d="M3.4 10.6L20.6 3.4 15.1 20.6l-3.7-7.4z" />
      <path d="M20.6 3.4L11.4 13.2" />
    </>
  ),

  "first-lead": () => (
    <>
      <circle cx="11" cy="8" r="3.6" />
      <path d="M3.8 20.4a7.2 7.2 0 0 1 14.4 0" />
      <path d="M19 2.8v4M17 4.8h4" />
    </>
  ),

  "sent-10": () => (
    <>
      <EnvelopeSmall />
      <Count>10</Count>
    </>
  ),

  "streak-5": () => (
    <>
      <rect x="2.8" y="4.6" width="18.4" height="16.4" rx="2.6" />
      <path d="M2.8 9.6h18.4M8 2.8v3.6M16 2.8v3.6" />
      <path d="M5.6 15.2h.01M8.8 15.2h.01M12 15.2h.01M15.2 15.2h.01M18.4 15.2h.01" />
    </>
  ),

  "leads-10": () => (
    <>
      <PersonSmall />
      <Count>10</Count>
    </>
  ),

  "sent-50": () => (
    <>
      <EnvelopeSmall />
      <Count>50</Count>
    </>
  ),

  "streak-10": () => (
    <>
      <rect x="2.8" y="4.6" width="18.4" height="16.4" rx="2.6" />
      <path d="M2.8 9.6h18.4M8 2.8v3.6M16 2.8v3.6" />
      <path d="M5.6 13.4h.01M8.8 13.4h.01M12 13.4h.01M15.2 13.4h.01M18.4 13.4h.01M5.6 17.2h.01M8.8 17.2h.01M12 17.2h.01M15.2 17.2h.01M18.4 17.2h.01" />
    </>
  ),

  "sent-100": () => (
    <>
      <EnvelopeSmall />
      <Count size={10.5}>100</Count>
    </>
  ),
};

export function hasDrawing(id: string | undefined): id is string {
  return !!id && Object.prototype.hasOwnProperty.call(DRAWINGS, id);
}

function MarkText({ mark }: { mark: string }) {
  const size = mark.length <= 2 ? 16 : mark.length === 3 ? 13 : 10.5;
  return (
    <text className="st-count st-mark" x={C} y={C + size * 0.35} fontSize={size} textAnchor="middle">
      {mark}
    </text>
  );
}

export function StampArt({
  id,
  mark,
  state,
  progress = 0,
  px,
  className = "",
}: {
  id?: string;
  mark: string;
  state: StampState;
  progress?: number;
  px: number;
  className?: string;
}) {
  const p = Math.min(1, Math.max(0, progress));
  const arc = Math.max(p * 100, 1.5);
  const scale = px < 40 ? 1.18 : 1.1;
  const drawn = hasDrawing(id);

  return (
    <svg
      className={`st-seal st-${state} st-h-${stampHue(id)} ${className}`.trim()}
      style={state === "near" ? ({ "--p": p } as CSSProperties) : undefined}
      width={px}
      height={px}
      viewBox="0 0 48 48"
      aria-hidden="true"
      focusable="false"
    >
      <path className="st-edge" d={state === "none" ? EDGE_DASHED : EDGE} />
      {state === "earned" && <circle className="st-ring" cx={C} cy={C} r={RING_R} pathLength={100} transform={`rotate(-90 ${C} ${C})`} />}
      {state === "near" && (
        <>
          <circle className="st-track" cx={C} cy={C} r={RING_R} />
          {p > 0 && <circle className="st-arc" cx={C} cy={C} r={RING_R} pathLength={100} strokeDasharray={`${arc} 100`} transform={`rotate(-90 ${C} ${C})`} />}
        </>
      )}
      {drawn ? (
        <g className="st-glyph" transform={`translate(${C} ${C}) scale(${scale}) translate(-12 -12)`}>
          {DRAWINGS[id!]()}
        </g>
      ) : (
        <MarkText mark={mark} />
      )}
    </svg>
  );
}
