"use client";

import { useEffect } from "react";
import { setSoundsEnabled } from "@/lib/client/sounds";

/** Turns sounds on or off for this page, following the person's Settings choice. Renders nothing. */
export function SoundsProvider({ enabled }: { enabled: boolean }): null {
  useEffect(() => {
    setSoundsEnabled(enabled);
    return () => setSoundsEnabled(false);
  }, [enabled]);
  return null;
}
