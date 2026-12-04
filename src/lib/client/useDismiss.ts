"use client";

import { useEffect, useRef } from "react";

type Options = {
  /** True when a pointer press at this element should NOT close the panel (the panel itself, its button, a dialog it opened). */
  inside: (target: Element) => boolean;
  /** Called on an outside press or Escape. */
  onDismiss: () => void;
  /** Called after Escape closed it, e.g. to put focus back on the button. */
  onEscape?: () => void;
};

/** While `open`, closes a pop-up on a press outside it or on Escape. */
export function useDismiss(open: boolean, { inside, onDismiss, onEscape }: Options) {
  // Kept in a ref so the listeners are added once per open, however the callers' functions change.
  const latest = useRef({ inside, onDismiss, onEscape });
  latest.current = { inside, onDismiss, onEscape };

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!latest.current.inside(e.target as Element)) latest.current.onDismiss();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      latest.current.onDismiss();
      latest.current.onEscape?.();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
}
