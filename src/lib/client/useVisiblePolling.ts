"use client";

import { useEffect } from "react";

/**
 * Calls `tick` every `ms` while the tab is showing, and straight away when you come back to it.
 * When the tab is hidden the timer is stopped too, so nothing runs in the background.
 * `tick` should be stable (wrap it in useCallback).
 */
export function useVisiblePolling(tick: () => void, ms: number) {
  useEffect(() => {
    let t: ReturnType<typeof setInterval> | undefined;
    const stop = () => {
      if (t !== undefined) clearInterval(t);
      t = undefined;
    };
    const start = () => {
      if (t === undefined) t = setInterval(tick, ms);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        tick();
        start();
      } else {
        stop();
      }
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [tick, ms]);
}
