"use client";

import { useEffect, useRef, useState } from "react";
import { backdropOf, brightness, clamp01, keepMoving, smooth, toRgba, type ShadeAt } from "./dither";
import "@/app/styles/landing-dither-leads.css";

// Same light as DitherSun: from the upper left, a little in front.
const LIGHT = (() => {
  const v = [-0.52, -0.7, 0.5];
  const n = Math.hypot(v[0], v[1], v[2]);
  return v.map((c) => c / n) as [number, number, number];
})();
const DENSEST = 0.76;

// Oblique view: one unit of depth moves a point this far right and up on screen.
const CX = 0.85;
const CY = 0.55;

type Slab = { x: number; y: number; w: number; t: number; d: number };

// A stack of lead cards with the top one lifted and slid off to the right:
// one lead taken from the shared list. All sizes are in units of the box height.
function stack(time = 0): Slab[] {
  // The taken card hovers and drifts a little, as if it is being carried off.
  // Both only move back and down from the resting spot, which already touches the box edges.
  const lift = -0.035 * (0.5 - 0.5 * Math.cos(time * 1.3));
  const drift = -0.06 * (0.5 - 0.5 * Math.cos(time * 0.6));
  const t = 0.12;
  const gap = 0.055;
  const w = 1.22;
  const d = 0.4;
  return [
    { x: 0.04, y: 0, w, t, d },
    { x: 0.09, y: t + gap, w, t, d },
    { x: 0.03, y: 2 * (t + gap), w, t, d },
    { x: 0.48 + drift, y: 3 * (t + gap) + 0.11 + lift, w, t, d },
  ];
}

const inside = (s: Slab, x: number, y: number, z: number) =>
  x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.t && z >= 0 && z <= s.d;

// Share of light that reaches a point, walking towards the light through the slabs.
// Three slightly spread rays give the shadow a soft edge.
function lit(slabs: Slab[], x: number, y: number, z: number): number {
  let open = 0;
  for (const spread of [-0.06, 0, 0.06]) {
    const sx = -LIGHT[0] / -LIGHT[1] + spread;
    const sz = LIGHT[2] / -LIGHT[1] - spread;
    let hit = false;
    for (let h = 0.012; h < 1 && !hit; h += 0.018) {
      const px = x - sx * h;
      const py = y + h;
      const pz = z - sz * h;
      for (const s of slabs) if (inside(s, px, py, pz)) hit = true;
    }
    if (!hit) open++;
  }
  return open / 3;
}

export function DitherLeads() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const shade = (): ShadeAt => {
      const ink = toRgba(getComputedStyle(c).color);
      const page = backdropOf(c.parentElement ?? c);
      const lightInk = !!ink && !!page && brightness(ink) > brightness(page);
      // Spread a little wider than DitherSun so the top, front and side of a thin card read apart.
      const tone = (facing: number) => {
        const dark = clamp01((0.85 - facing) / 1.1);
        const d = lightInk ? 1 - dark : dark;
        return (0.1 + 0.9 * d) * DENSEST;
      };
      return (time) => {
        const slabs = stack(time);
        return (px, py, w, h) => {
        const u = h;
        const sx = px / u;
        const sy = (h - py) / u; // height above the floor line, in units of the box height
        const fall = 0.1 * (px / w) + 0.06 * (py / h); // light fades a little away from the upper left
        for (let i = slabs.length - 1; i >= 0; i--) {
          const s = slabs[i];
          const top = s.y + s.t;
          // Top face
          const zt = (sy - top) / CY;
          if (zt >= 0 && zt <= s.d) {
            const xt = sx - zt * CX;
            if (xt >= s.x && xt <= s.x + s.w) {
              // Leave the thin gap under a card that rests right on top blank, so the cards read apart.
              if (slabs.some((o) => o !== s && inside(o, xt, top + 0.08, zt))) return 0;
              const sun = lit(slabs, xt, top, zt);
              const facing = -LIGHT[1] * (0.35 + 0.65 * sun) - 0.55 * (1 - sun);
              return tone(facing - fall);
            }
          }
          // Front face
          if (sx >= s.x && sx <= s.x + s.w && sy >= s.y && sy <= top) {
            const below = smooth(0, s.t * 0.9, sy - s.y); // a touch darker where it rests on the card below
            return tone(LIGHT[2] - fall - 0.18 * (1 - below));
          }
          // Right side face
          const zr = (sx - s.x - s.w) / CX;
          if (zr >= 0 && zr <= s.d) {
            const yr = sy - zr * CY;
            if (yr >= s.y && yr <= top) return tone(LIGHT[0] - fall);
          }
        }
        return 0;
        };
      };
    };
    return keepMoving(c, shade, () => setReady(true));
  }, []);

  return (
    <div className="ld-leads-art" data-ready={ready ? "" : undefined} aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
