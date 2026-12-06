"use client";

import { useEffect } from "react";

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
