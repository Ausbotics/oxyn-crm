"use client";

import { useEffect, useRef, useState } from "react";
import { backdropOf, brightness, clamp01, keepMoving, smooth, toRgba, type ShadeAt } from "./dither";
import "@/app/styles/landing-dither-pricing.css";

/** Same light as DitherSun: from the upper left, a little toward the viewer. */
const LIGHT = (() => {
  const v = [-0.52, -0.7, 0.5];
  const n = Math.hypot(v[0], v[1], v[2]);
  return v.map((c) => c / n) as [number, number, number];
})();
const DENSEST = 0.76;

/** How much of a face is in shadow, from its normal (x right, y down, z toward the viewer). */
const darkOf = (n: [number, number, number]) => clamp01((1 - (n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2])) / 1.2);
const TOP = darkOf([0, -1, 0]);
const FRONT = darkOf([0, 0, 1]);
const SIDE = darkOf([1, 0, 0]);

/** Free, Team, Business: three blocks rising toward the prices. */
const HEIGHTS = [0.34, 0.62, 1];

export function DitherPricing() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const shade = (): ShadeAt => {
      const ink = toRgba(getComputedStyle(c).color);
      const page = backdropOf(c.parentElement ?? c);
      const lightInk = !!ink && !!page && brightness(ink) > brightness(page);
      // Spread the three faces over the whole range, so each stays readable at a small size.
      const tone = (dark: number) => {
        const k = clamp01((dark - TOP) / (SIDE - TOP));
        const d = lightInk ? Math.pow(1 - k, 1.6) : Math.pow(k, 0.8);
        return (0.22 + 0.78 * d) * DENSEST;
      };
      return (time) => {
        // Each block breathes up and down a little, out of step, like a live chart; the tallest stays in the box.
        const heights = HEIGHTS.map((v, i) => v * (0.9 + 0.1 * (0.5 + 0.5 * Math.sin(time * 0.9 - i * 0.85))));
        return (x, y, w, h) => {
        // Oblique view: each block shows its front, its lit top and its shaded right side.
        const bw = w / 4.4;
        const dx = bw * 0.42;
        const dy = bw * 0.3;
        const gap = dx * 0.95;
        const floor = h;
        const tall = floor - dy;
        for (let i = HEIGHTS.length - 1; i >= 0; i--) {
          const x0 = i * (bw + gap);
          const top = floor - heights[i] * tall;
          // Front face: darker toward the floor, as if the ground holds a little shade.
          if (x >= x0 && x <= x0 + bw && y >= top && y <= floor) {
            const down = (y - top) / (floor - top);
            return tone(FRONT + 0.22 * smooth(0.35, 1, down) - 0.08 * (1 - (x - x0) / bw));
          }
          // Right side face, turned away from the light.
          const t = (x - x0 - bw) / dx;
          if (t >= 0 && t <= 1) {
            const r = (floor - t * dy - y) / (floor - top);
            if (r >= 0 && r <= 1) return tone(SIDE - 0.1 * r);
          }
          // Top face, the brightest: lightest at the back left, nearest the light.
          const s = (top - y) / dy;
          if (s >= 0 && s <= 1) {
            const u = (x - x0 - s * dx) / bw;
            if (u >= 0 && u <= 1) return tone(TOP + 0.12 * (1 - s) * u);
          }
        }
        return 0;
        };
      };
    };
    return keepMoving(c, shade, () => setReady(true), 4.2);
  }, []);

  return (
    <div className="ld-pricing-art" data-ready={ready ? "" : undefined} aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
