"use client";

import { useEffect, useRef } from "react";

type Options = {
  inside: (target: Element) => boolean;
  onDismiss: () => void;
  onEscape?: () => void;
};

export function useDismiss(open: boolean, { inside, onDismiss, onEscape }: Options) {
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
