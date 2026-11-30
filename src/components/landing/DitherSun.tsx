"use client";

import { useEffect, useRef, useState } from "react";
import { backdropOf, brightness, clamp01, keepPainted, toRgba, type Shade } from "./dither";
import "@/app/styles/landing-dither.css";

/** Where the light comes from: up and to the left, a little in front (a unit vector). */
const LIGHT = (() => {
  const v = [-0.52, -0.7, 0.5];
  const n = Math.hypot(v[0], v[1], v[2]);
  return v.map((c) => c / n) as [number, number, number];
})();
/** The densest the dots get, as in the hero ball. */
const DENSEST = 0.76;

/**
 * "Tomorrow morning": the hero's dotted ball again, more than half risen behind the footer's dotted horizon.
 * The box is 1.3 radii tall with the centre one radius down, so the ball's foot sinks into the horizon's dots
 * instead of ending in a flat cut. It is lit from the upper left and never moves.
 *
 * On a light page the dots draw the shaded side (like ink); on a dark page the ink is lighter than the page,
 * so the dots draw the lit side instead, exactly as the hero ball does.
 */
export function DitherSun() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const shade = (): Shade => {
      const ink = toRgba(getComputedStyle(c).color);
      const page = backdropOf(c.parentElement ?? c);
      const lightInk = !!ink && !!page && brightness(ink) > brightness(page);
      return (x, y, w, h) => {
        const r = Math.min(w / 2, h / 1.3);
        const u = (x - w / 2) / r;
        const v = (y - r) / r; // -1 at the top of the ball, 0 at its middle, 0.3 at the bottom of the box
        const q = u * u + v * v;
        if (q > 1) return 0;
        const facing = u * LIGHT[0] + v * LIGHT[1] + Math.sqrt(1 - q) * LIGHT[2];
        const dark = clamp01((1 - facing) / 1.2);
        const d = lightInk ? 1 - dark : dark;
        // A floor, so even the brightest part keeps a few dots and the whole ball reads as one shape.
        return (0.16 + 0.84 * Math.pow(d, 1.1)) * DENSEST;
      };
    };
    return keepPainted(c, shade, () => setReady(true));
  }, []);

  return (
    <div className="ld-sun" data-ready={ready ? "" : undefined} aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
