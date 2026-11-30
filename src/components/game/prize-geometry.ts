import type { PrizeSize, PrizeState } from "./prize-table";

// ---------- Geometry ----------

export type Pt = [number, number];
export const num = (n: number) => String(Math.round(n * 100) / 100);
export const pt = (p: Pt) => `${num(p[0])} ${num(p[1])}`;
export const dist = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const toward = (from: Pt, to: Pt, by: number): Pt => {
  const d = dist(from, to) || 1;
  return [from[0] + ((to[0] - from[0]) * by) / d, from[1] + ((to[1] - from[1]) * by) / d];
};
export const mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
/** Scale about a point (the way a face is shrunk inside its outline). */
export const scaleAbout = (cx: number, cy: number, kx: number, ky = kx) => `translate(${cx} ${cy}) scale(${kx} ${ky}) translate(${-cx} ${-cy})`;
export const circle = (cx: number, cy: number, r: number) => `M${cx} ${cy - r}a${r} ${r} 0 1 1 0 ${2 * r}a${r} ${r} 0 1 1 0 ${-2 * r}Z`;

/** A closed shape through the points with rounded corners. It starts at the tip of the first corner (so dashes centre on it). */
export function roundPoly(pts: Pt[], r: number | number[]): string {
  const n = pts.length;
  const at = (i: number) => (Array.isArray(r) ? r[i] : r);
  const cs = pts.map((p, i) => {
    const before = pts[(i + n - 1) % n];
    const after = pts[(i + 1) % n];
    return { a: toward(p, before, Math.min(at(i), dist(p, before) / 2)), p, b: toward(p, after, Math.min(at(i), dist(p, after) / 2)) };
  });
  const c0 = cs[0];
  const tip: Pt = [(c0.a[0] + 2 * c0.p[0] + c0.b[0]) / 4, (c0.a[1] + 2 * c0.p[1] + c0.b[1]) / 4];
  let d = `M${pt(tip)}Q${pt(mid(c0.p, c0.b))} ${pt(c0.b)}`;
  for (let i = 1; i < n; i++) d += `L${pt(cs[i].a)}Q${pt(cs[i].p)} ${pt(cs[i].b)}`;
  return d + `L${pt(c0.a)}Q${pt(mid(c0.a, c0.p))} ${pt(tip)}Z`;
}

/** Points evenly round a centre, alternating between two radii (a star or a burst). `turn` rotates it, in degrees. */
export function burst(cx: number, cy: number, count: number, outer: number, inner: number, turn = 0): Pt[] {
  return Array.from({ length: count * 2 }, (_, i) => {
    const a = -Math.PI / 2 + (turn * Math.PI) / 180 + (i * Math.PI) / count;
    const r = i % 2 === 0 ? outer : inner;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Pt;
  });
}

/** A regular shape with `n` corners round a centre. */
export function regular(cx: number, cy: number, n: number, r: number, turn = 0): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (turn * Math.PI) / 180 + (i * 2 * Math.PI) / n;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as Pt;
  });
}

/** Scalloped edge: `n` round bumps, one centred at the top. Starts at a point between two bumps. */
export function scallops(n: number, rc: number, swell: number): string {
  const chord = 2 * rc * Math.sin(Math.PI / n);
  const rb = chord * swell;
  const cusp = (i: number): Pt => {
    const a = -Math.PI / 2 + ((i - 0.5) * 2 * Math.PI) / n;
    return [24 + rc * Math.cos(a), 24 + rc * Math.sin(a)];
  };
  let d = `M${pt(cusp(0))}`;
  for (let i = 1; i <= n; i++) d += `A${num(rb)} ${num(rb)} 0 0 1 ${pt(cusp(i % n))}`;
  return d + "Z";
}

/** A ship's wheel: a ring with eight rounded handles. Starts at the tip of the top handle. */
export function wheel(): string {
  const ring = 17.4;
  const w = 2.45;
  const tipR = 19.7;
  const phi = Math.asin(w / ring);
  const th = (k: number) => -Math.PI / 2 + (k * Math.PI) / 4;
  const at = (theta: number, radius: number, side: number, across: number): Pt => {
    const ux = Math.cos(theta);
    const uy = Math.sin(theta);
    return [24 + radius * ux - side * across * uy, 24 + radius * uy + side * across * ux];
  };
  const base = (k: number, side: number): Pt => [24 + ring * Math.cos(th(k) + side * phi), 24 + ring * Math.sin(th(k) + side * phi)];
  let d = `M24 ${num(24 - tipR - w)}A${w} ${w} 0 0 1 ${pt(at(th(0), tipR, 1, w))}L${pt(base(0, 1))}`;
  for (let k = 1; k <= 8; k++) {
    const kk = k % 8;
    d += `A${ring} ${ring} 0 0 1 ${pt(base(kk, -1))}`;
    if (k === 8) break;
    d += `L${pt(at(th(kk), tipR, -1, w))}A${w} ${w} 0 0 1 ${pt(at(th(kk), tipR, 1, w))}L${pt(base(kk, 1))}`;
  }
  d += `L${pt(at(th(0), tipR, -1, w))}A${w} ${w} 0 0 1 24 ${num(24 - tipR - w)}Z`;
  return d;
}

export type Frame = "ribbon" | "star" | "crown";

export type Shape = {
  /** The outside edge. */
  outline: string;
  /** The face path (the outline itself when omitted), shrunk by `k` about `c`. */
  face?: string;
  k: [number, number];
  c?: Pt;
  /** Where the middle of the drawing sits, and where it sits when a numeral goes beneath it (xl). */
  at: Pt;
  atNum: Pt;
  /** How big the drawing is at xl (a share of its 24-unit grid). */
  xs?: number;
  /** The numeral's centre x and baseline y (xl). */
  num: Pt;
  /** Dashes round the outline at sm, md, lg, xl, and where the first dash sits as a share of one dash-and-gap. */
  dash: [number, number, number, number];
  phase: number;
  /** What is added round it from Level 13: a ribbon beneath, or a laurel with a star or a crown on top. */
  frame?: Frame;
};

const HEX = roundPoly(regular(24, 24, 6, 23.4), 4.4);
const DIAMOND = roundPoly([[24, 0.8], [47.2, 24], [24, 47.2], [0.8, 24]], 5);
const PENNANT = roundPoly([[24, 2], [41, 2], [41, 46], [24, 38], [7, 46], [7, 2]], [0, 3, 3, 1.5, 3, 3]);
const SUNBURST = roundPoly(burst(24, 24, 12, 23, 18.6), Array.from({ length: 24 }, (_, i) => (i % 2 === 0 ? 1.1 : 0.5)));
const OCTAGON = roundPoly(regular(24, 24, 8, 24.6, 22.5), 3.8);
const GABLE = roundPoly(regular(24, 26.4, 5, 24.4), 4.2);
/** Four round lobes (a clover) meeting in four points. */
const CLOVER = "M24 7.75A11.5 11.5 0 1 1 40.25 24A11.5 11.5 0 1 1 24 40.25A11.5 11.5 0 1 1 7.75 24A11.5 11.5 0 1 1 24 7.75Z";
const LANDSCAPE = "M24 7.5a22.6 16.5 0 1 1 0 33a22.6 16.5 0 1 1 0-33Z";
const SHIELD = "M24 2.5Q33 7.2 39.8 7.2a2.2 2.2 0 0 1 2.2 2.2V23C42 34 34 41 24 46C14 41 6 34 6 23V9.4a2.2 2.2 0 0 1 2.2-2.2Q15 7.2 24 2.5Z";

export const SHAPES: Shape[] = [
  // 1 Sprout: round medal
  { outline: circle(24, 24, 22), k: [0.845, 0.845], at: [24, 24], atNum: [24, 20.8], num: [24, 37.4], dash: [12, 16, 24, 32], phase: 0 },
  // 2 Ribbon: scalloped rosette
  { outline: scallops(12, 19.4, 0.585), face: circle(24, 24, 22), k: [0.74, 0.74], at: [24, 24], atNum: [24, 21], num: [24, 36], dash: [12, 12, 12, 24], phase: 0.5 },
  // 3 Bell: hexagon
  { outline: HEX, k: [0.835, 0.835], at: [24, 24], atNum: [24, 20.2], num: [24, 37.4], dash: [12, 12, 18, 24], phase: 0 },
  // 4 Compass: diamond
  { outline: DIAMOND, k: [0.8, 0.8], at: [24, 24], atNum: [24, 20.6], num: [24, 35.8], xs: 0.74, dash: [8, 12, 16, 24], phase: 0 },
  // 5 Lantern: arched window
  { outline: "M24 2A19 19 0 0 1 43 21V42a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4V21A19 19 0 0 1 24 2Z", k: [0.84, 0.84], at: [24, 25], atNum: [24, 21.4], num: [24, 38.4], xs: 0.78, dash: [12, 14, 20, 28], phase: 0 },
  // 6 Kite: banner with a swallowtail
  { outline: PENNANT, k: [0.82, 0.82], at: [24, 22], atNum: [24, 16.8], num: [24, 32.2], xs: 0.78, dash: [12, 14, 20, 26], phase: 0 },
  // 7 Anchor: ship's wheel
  { outline: wheel(), face: circle(24, 24, 22), k: [0.64, 0.64], at: [24, 24], atNum: [24, 19.8], num: [24, 34.4], xs: 0.54, dash: [8, 8, 16, 16], phase: 0 },
  // 8 Key: oval cameo
  { outline: "M24 2a17.6 22 0 1 1 0 44a17.6 22 0 1 1 0-44Z", k: [0.83, 0.865], at: [24, 24], atNum: [24, 20.6], num: [24, 37.6], dash: [12, 16, 22, 30], phase: 0 },
  // 9 Trophy: rounded plaque
  { outline: "M24 4h9a11 11 0 0 1 11 11v18a11 11 0 0 1-11 11H15a11 11 0 0 1-11-11V15A11 11 0 0 1 15 4Z", k: [0.82, 0.82], at: [24, 24], atNum: [24, 20.8], num: [24, 36.8], dash: [8, 12, 16, 24], phase: 0 },
  // 10 Star: starburst seal
  { outline: SUNBURST, face: circle(24, 24, 22), k: [0.69, 0.69], at: [24, 24], atNum: [24, 20.8], num: [24, 35.8], xs: 0.78, dash: [12, 12, 12, 12], phase: 0 },
  // 11 Crown: crest
  { outline: SHIELD, k: [0.82, 0.82], c: [24, 24], at: [24, 22.6], atNum: [24, 19.6], num: [24, 35], xs: 0.78, dash: [12, 14, 20, 28], phase: 0 },
  // 12 Comet: teardrop pointing up and to the right
  { outline: "M40.58 3.87Q45 3 44.13 7.42L39.66 30.09A18.5 18.5 0 1 1 17.91 8.34Z", k: [0.83, 0.83], c: [21.5, 26.5], at: [22, 26], atNum: [21.6, 22.6], num: [21.6, 38.2], xs: 0.8, dash: [12, 14, 20, 28], phase: 0 },
  // 13 Feather: octagon on a ribbon
  { outline: OCTAGON, k: [0.84, 0.84], at: [24, 24], atNum: [24, 24], num: [24, 24], dash: [8, 8, 16, 24], phase: 0, frame: "ribbon" },
  // 14 Rocket: gable on a ribbon
  { outline: GABLE, k: [0.8, 0.8], c: [24, 26.4], at: [24, 27], atNum: [24, 27], num: [24, 24], dash: [10, 10, 15, 20], phase: 0, frame: "ribbon" },
  // 15 Lighthouse: clover on a ribbon
  { outline: CLOVER, k: [0.8, 0.8], at: [24, 24], atNum: [24, 24], num: [24, 24], dash: [8, 8, 16, 16], phase: 0, frame: "ribbon" },
  // 16 Mountain: landscape oval on a ribbon
  { outline: LANDSCAPE, k: [0.84, 0.8], at: [24, 24], atNum: [24, 24], num: [24, 24], dash: [12, 16, 22, 30], phase: 0, frame: "ribbon" },
  // 17 Planet: round coin with a laurel and a star
  { outline: circle(24, 24, 22), k: [0.845, 0.845], at: [24, 24], atNum: [24, 20.4], num: [24, 36.6], dash: [12, 16, 24, 32], phase: 0, frame: "star" },
  // 18 Moon: crest with a laurel and a star
  { outline: SHIELD, k: [0.82, 0.82], c: [24, 24], at: [24, 22.6], atNum: [24, 19.4], num: [24, 34.6], xs: 0.78, dash: [12, 14, 20, 28], phase: 0, frame: "star" },
  // 19 Gem: hexagon with a laurel and a crown
  { outline: HEX, k: [0.835, 0.835], at: [24, 24], atNum: [24, 20.6], num: [24, 36.6], dash: [12, 12, 18, 24], phase: 0, frame: "crown" },
  // 20 Sun: soft rosette with a laurel and a crown
  { outline: scallops(16, 19.6, 0.6), face: circle(24, 24, 22), k: [0.75, 0.75], at: [24, 24], atNum: [24, 20.8], num: [24, 36.2], dash: [16, 16, 16, 32], phase: 0.5, frame: "crown" },
];

// ---------- Sizes ----------

export const PX: Record<PrizeSize, number> = { sm: 20, md: 28, lg: 44, xl: 72 };
export const ORDER: PrizeSize[] = ["sm", "md", "lg", "xl"];
/** How big the drawing is (a share of its 24-unit grid) at each size. */
export const DRAW: Record<PrizeSize, number> = { sm: 1, md: 0.92, lg: 0.9, xl: 0.84 };
/** The line weight on screen, in pixels: the drawing, and the dashed outline. */
export const LINE: Record<PrizeSize, number> = { sm: 1, md: 1.3, lg: 1.6, xl: 2 };
export const EDGE: Record<PrizeSize, number> = { sm: 1.25, md: 1.5, lg: 1.5, xl: 1.7 };

/** How a shape is dashed: a dash centred on the first point, the rest evenly round (the outline is measured as 100). */
export function dashes(shape: Shape, size: PrizeSize, state: PrizeState) {
  const count = shape.dash[ORDER.indexOf(size)];
  const period = 100 / count;
  const dash = period * (state === "next" ? 0.62 : 0.5);
  return { strokeDasharray: `${num(dash)} ${num(period - dash)}`, strokeDashoffset: num(dash / 2 - shape.phase * period) };
}

/** Where the medal sits when there is a frame round it. */
export const MEDAL: Record<Frame, string> = {
  ribbon: `translate(0 -3.2) ${scaleAbout(24, 24, 0.8)}`,
  star: `translate(0 2.6) ${scaleAbout(24, 24, 0.7)}`,
  crown: `translate(0 2.6) ${scaleAbout(24, 24, 0.7)}`,
};
export const MEDAL_K: Record<Frame, number> = { ribbon: 0.8, star: 0.7, crown: 0.7 };
