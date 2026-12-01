"use client";

import { useEffect } from "react";
import { playSound, setSoundsEnabled } from "@/lib/client/sounds";

const CLICKABLE = "button, a[href], [role=button], summary, label[for]";

/** Turns the sound switch on or off, and plays a quiet click for presses on buttons and links. Renders nothing. */
export function SoundsProvider({ enabled }: { enabled: boolean }): null {
  useEffect(() => {
    setSoundsEnabled(enabled);
    if (!enabled) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const el = target.closest(CLICKABLE);
      if (!el) return;
      if (el.closest("[data-no-sound]")) return;
      if ((el as HTMLButtonElement).disabled === true || el.getAttribute("aria-disabled") === "true") return;
      playSound("click");
    };

    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      setSoundsEnabled(false);
    };
  }, [enabled]);

  return null;
}
