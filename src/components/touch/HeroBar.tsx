"use client";

import { useEffect, useRef, useState } from "react";
import { Count } from "@/components/celebrate/parts";
import { calmNow, readStore, writeStore } from "./store";

function Spark() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
      <path d="M12 1.5c.9 5.6 3.4 8.6 9.5 10.5-6.1 1.9-8.6 4.9-9.5 10.5C11.1 16.9 8.6 13.9 2.5 12 8.6 10.1 11.1 7.1 12 1.5z" fill="var(--a-yellow)" stroke="var(--a-yellow-edge)" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * The level bar on Home. When your points are higher than this browser last saw, the bar grows from the old
 * value with a springy overshoot, a spark pops at its tip and the number counts up. Plays every time points went up
 * since the last view. (Crossing into a new level is celebrated by the live layer, not here.)
 */
export function HeroBar({ meId, total, from, to, pct, goal }: { meId: string; total: number; from: number; to: number; pct: number; goal: string }) {
  const [shown, setShown] = useState(pct);
  const [instant, setInstant] = useState(false);
  const [anim, setAnim] = useState<{ from: number; n: number } | null>(null);
  const ran = useRef(false);

  useEffect(() => {
    const key = `touch:points:${meId}`;
    const last = readStore<number>(key);
    writeStore(key, total);
    if (ran.current && last === total) return;
    ran.current = true;
    if (last === null || total <= last || calmNow()) return;
    const old = last >= from && to > from ? Math.max(0, Math.min(100, ((last - from) / (to - from)) * 100)) : 0;
    setInstant(true);
    setShown(old);
    setAnim({ from: last, n: Date.now() });
    // No clean-up on purpose: these finish the move even if React runs this effect twice in development.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        setInstant(false);
        setShown(pct);
      }),
    );
    window.setTimeout(() => setAnim((a) => (a ? { ...a, n: -1 } : a)), 1700);
  }, [meId, total, from, to, pct]);

  return (
    <div className="h-hero-bar">
      <div className="tt-bar-wrap">
        <div className="a-bar h-track" role="progressbar" aria-valuemin={from} aria-valuemax={to} aria-valuenow={total} aria-label={`Progress to ${goal}`}>
          <span className="a-bar-fill tt-fill" data-instant={instant ? "" : undefined} style={{ width: `${shown}%`, ["--a-fill" as string]: "var(--a-yellow)" }} />
        </div>
        {anim && anim.n !== -1 && (
          <span className="sm-spark tt-spark" key={anim.n} style={{ left: `${pct}%` }} aria-hidden="true">
            <Spark />
          </span>
        )}
      </div>
      <span className="a-num h-hero-count">
        {anim ? <Count from={anim.from} to={total} delay={0} duration={700} /> : total} / {to}
      </span>
    </div>
  );
}
