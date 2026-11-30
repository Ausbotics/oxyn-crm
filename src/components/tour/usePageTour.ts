"use client";

import { driver, type DriveStep, type Driver } from "driver.js";
import "driver.js/dist/driver.css";
import { useCallback, useEffect, useRef } from "react";
import { markGuideSeen } from "@/app/guide-actions";
import type { GuideKey } from "@/lib/tours/keys";
import type { TourStep } from "./types";

/** Only one tour on screen at a time, across the whole app. */
let active: Driver | null = null;

const sel = (anchor: string) => `[data-tour="${anchor}"]`;

function visible(anchor: string): boolean {
  const el = document.querySelector(sel(anchor));
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0;
}

function waitFor(anchor: string, ms = 1500): Promise<void> {
  return new Promise((resolve) => {
    const start = performance.now();
    const tick = () => {
      if (visible(anchor) || performance.now() - start > ms) resolve();
      else requestAnimationFrame(tick);
    };
    tick();
  });
}

function play(steps: TourStep[], onEnd?: () => void) {
  if (active) return;
  // Steps whose anchor isn't on screen (phone vs desktop variants) are dropped, unless they prepare their own surface.
  const usable = steps.filter((s) => !s.anchor || s.prepare || visible(s.anchor));
  if (!usable.length) return;

  const toDrive = (s: TourStep): DriveStep => ({
    element: s.anchor ? sel(s.anchor) : undefined,
    popover: { title: s.title, description: s.description, side: s.side, align: "start" },
  });

  const d = driver({
    showProgress: usable.length > 1,
    progressText: "{{current}} of {{total}}",
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Done",
    allowClose: true,
    overlayOpacity: 0.45,
    stagePadding: 6,
    stageRadius: 14,
    smoothScroll: true,
    popoverClass: "ot-tour",
    steps: usable.map(toDrive),
    onNextClick: async (_el, _step, { driver: drv }) => {
      const next = usable[(drv.getActiveIndex() ?? 0) + 1];
      if (!next) return drv.destroy();
      if (next.prepare) {
        next.prepare();
        if (next.anchor) await waitFor(next.anchor);
      }
      drv.moveNext();
    },
    onPrevClick: async (_el, _step, { driver: drv }) => {
      const prev = usable[(drv.getActiveIndex() ?? 0) - 1];
      if (!prev) return;
      if (prev.prepare) {
        prev.prepare();
        if (prev.anchor) await waitFor(prev.anchor);
      }
      drv.movePrevious();
    },
    onDestroyed: () => {
      active = null;
      onEnd?.();
    },
  });
  active = d;
  const first = usable[0];
  if (first.prepare) {
    first.prepare();
    void (first.anchor ? waitFor(first.anchor) : Promise.resolve()).then(() => d.drive());
  } else d.drive();
}

/**
 * The page's guide.
 * - `start()` plays the overview. It starts by itself once per person when `ready` is true and
 *   the person hasn't seen `key` yet (`seen` comes from the server: user.seenGuides). Done, close,
 *   Esc and clicking outside all mark it seen.
 * - `run(steps)` plays a task guide on demand. It never starts by itself and never marks anything seen.
 */
export function usePageTour(key: GuideKey, overview: TourStep[], opts: { ready?: boolean; seen: boolean }) {
  const ready = opts.ready ?? true;
  const seenRef = useRef(opts.seen);
  const stepsRef = useRef(overview);
  stepsRef.current = overview;

  const start = useCallback(() => {
    play(stepsRef.current, () => {
      if (!seenRef.current) {
        seenRef.current = true;
        void markGuideSeen(key);
      }
    });
  }, [key]);

  const run = useCallback((steps: TourStep[]) => play(steps), []);

  useEffect(() => {
    if (!ready || seenRef.current) return;
    // Let the page settle (fonts, first paint) before the spotlight appears.
    const t = window.setTimeout(start, 700);
    return () => window.clearTimeout(t);
  }, [ready, start]);

  useEffect(() => () => {
    active?.destroy();
  }, []);

  return { start, run };
}
