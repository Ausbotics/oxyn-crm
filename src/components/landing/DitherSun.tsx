"use client";

import { useEffect, useRef, useState } from "react";
import { backdropOf, brightness, clamp01, keepMoving, toRgba, type ShadeAt } from "./dither";
import "@/app/styles/landing-dither.css";

const LIGHT = (() => {
  const v = [-0.52, -0.7, 0.5];
  const n = Math.hypot(v[0], v[1], v[2]);
  return v.map((c) => c / n) as [number, number, number];
})();
const DENSEST = 0.76;

export function DitherSun() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const shade = (): ShadeAt => {
      const ink = toRgba(getComputedStyle(c).color);
      const page = backdropOf(c.parentElement ?? c);
      const lightInk = !!ink && !!page && brightness(ink) > brightness(page);
      return (time) => {
        // The light swings gently around its resting place, so the lit side drifts over the ball.
        const a = 0.35 * Math.sin(time * 0.4);
        const L0 = LIGHT[0] * Math.cos(a) - LIGHT[1] * Math.sin(a);
        const L1 = LIGHT[0] * Math.sin(a) + LIGHT[1] * Math.cos(a);
        return (x, y, w, h) => {
        const r = Math.min(w / 2, h / 1.3);
        const u = (x - w / 2) / r;
        const v = (y - r) / r;
        const q = u * u + v * v;
        if (q > 1) return 0;
        const facing = u * L0 + v * L1 + Math.sqrt(1 - q) * LIGHT[2];
        const dark = clamp01((1 - facing) / 1.2);
        const d = lightInk ? 1 - dark : dark;
        return (0.16 + 0.84 * Math.pow(d, 1.1)) * DENSEST;
        };
      };
    };
    return keepMoving(c, shade, () => setReady(true));
  }, []);

  return (
    <div className="ld-sun" data-ready={ready ? "" : undefined} aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
