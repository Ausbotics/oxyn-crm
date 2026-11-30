"use client";

import { useEffect, useState } from "react";
import { Announce, useAfter, wantsCalm } from "@/components/celebrate/parts";

/** "+4" floats up beside the level line in the sidebar (or the bottom left when the sidebar is tucked away). */
export function PointsChip({ by, calm, onDone }: { by: number; calm: boolean; onDone: () => void }) {
  const [at, setAt] = useState<{ left: number; top: number } | null>(null);
  useAfter(calm ? 1600 : 1300, onDone);
  useEffect(() => {
    const el = Array.from(document.querySelectorAll<HTMLElement>(".side .lvl, .side .who-me")).find((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.left >= 0 && r.right <= window.innerWidth;
    });
    const r = el?.getBoundingClientRect();
    setAt(r ? { left: r.right - 36, top: r.top - 8 } : { left: 20, top: window.innerHeight - 64 });
  }, []);
  if (!at) return null;
  return (
    <span className={`live-chip a-num${calm ? " live-calm" : ""}`} style={{ left: at.left, top: at.top }} aria-hidden="true">
      <Announce text={`${by} ${by === 1 ? "point" : "points"} added`} />+{by}
    </span>
  );
}

/** The level bar under your name fills to the new spot; across a new tier it runs to the end first and starts over. */
export function fillBar(from: number, to: number, crossed: boolean) {
  if (wantsCalm()) return;
  const pct = (n: number) => `${Math.round(Math.max(0, Math.min(1, n)) * 100)}%`;
  const frames: Keyframe[] = crossed
    ? [{ width: pct(from) }, { width: "100%", offset: 0.55 }, { width: "0%", offset: 0.56 }, { width: pct(to) }]
    : [{ width: pct(from) }, { width: pct(to) }];
  document.querySelectorAll<HTMLElement>(".side-lvl-bar > span, .lv-fill").forEach((el) => {
    if (typeof el.animate === "function") el.animate(frames, { duration: crossed ? 1100 : 700, easing: "cubic-bezier(.22, 1, .36, 1)" });
  });
}
