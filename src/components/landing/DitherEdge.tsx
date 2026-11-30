"use client";

import { useEffect, useRef, useState } from "react";
import { clamp01, keepPainted, smooth, type Shade } from "./dither";
import "@/app/styles/landing-dither.css";

/**
 * A dotted horizon: the top of a coloured band (the league's blue field, the footer) rises out of the page
 * as square dots that get denser toward the band until they are solid and meet it without a seam. The line
 * where the dots thicken rolls gently, so it reads as a horizon and not a ruler-straight gradient.
 *
 * It sits just above its band, in the band's own colour (set in landing-dither.css), and never moves.
 * `phase` shifts the roll so two horizons on the page don't match.
 */
export function DitherEdge({ phase = 0, className }: { phase?: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const shade = (): Shade => (x, y, w, h) => {
      const t = y / h; // 0 at the top of the strip, 1 where it meets the band
      const long = Math.max(640, w * 0.85);
      const roll = 0.11 * Math.sin((x / long) * Math.PI * 2 + phase) + 0.04 * Math.sin((x / 230) * Math.PI * 2 + phase * 2.3);
      const d = clamp01((t - 0.1 + roll) / 0.92);
      // Sparse at the top, then the last stretch closes up completely so the strip joins the band.
      return Math.max(d * d * 0.92, smooth(0.8, 0.98, t));
    };
    return keepPainted(c, shade, () => setReady(true));
  }, [phase]);

  return (
    <div className={`ld-edge${className ? ` ${className}` : ""}`} data-ready={ready ? "" : undefined} aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
