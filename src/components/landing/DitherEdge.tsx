"use client";

import { useEffect, useRef, useState } from "react";
import { clamp01, keepMoving, smooth, type ShadeAt } from "./dither";
import "@/app/styles/landing-dither.css";

export function DitherEdge({ phase: start = 0, className }: { phase?: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const shade = (): ShadeAt => (time) => (x, y, w, h) => {
      const t = y / h;
      const phase = start + time * 0.35;
      const long = Math.max(640, w * 0.85);
      const roll = 0.11 * Math.sin((x / long) * Math.PI * 2 + phase) + 0.04 * Math.sin((x / 230) * Math.PI * 2 + phase * 2.3);
      const d = clamp01((t - 0.1 + roll) / 0.92);
      return Math.max(d * d * 0.92, smooth(0.8, 0.98, t));
    };
    return keepMoving(c, shade, () => setReady(true));
  }, [start]);

  return (
    <div className={`ld-edge${className ? ` ${className}` : ""}`} data-ready={ready ? "" : undefined} aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
