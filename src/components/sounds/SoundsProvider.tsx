"use client";

import { useEffect } from "react";
import { setSoundsEnabled } from "@/lib/client/sounds";

export function SoundsProvider({ enabled }: { enabled: boolean }): null {
  useEffect(() => {
    setSoundsEnabled(enabled);
    return () => setSoundsEnabled(false);
  }, [enabled]);
  return null;
}
