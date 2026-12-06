"use client";

import { useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { useDismiss } from "@/lib/client/useDismiss";

export function RowMenu({ label, children, tour }: { label: string; children: ReactNode; tour?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panel = useId();

  useDismiss(open, {
    inside: (t) => Boolean(root.current?.contains(t) || t.closest?.("dialog")),
    onDismiss: () => setOpen(false),
    onEscape: () => root.current?.querySelector<HTMLButtonElement>(".rm-btn")?.focus(),
  });

  const closeUnlessKept = (e: MouseEvent) => {
    const t = e.target as Element;
    if (t.closest("dialog")) return;
    if (!t.closest("[data-keep-open]") && t.closest("button, a")) setOpen(false);
  };

  return (
    <div className="rm" ref={root} data-open={open ? "" : undefined}>
      <button
        type="button"
        className="rm-btn"
        aria-expanded={open}
        aria-controls={panel}
        aria-label={`More for ${label}`}
        data-tip="More"
        data-tour={tour}
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
          <circle cx="5.5" cy="12" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="18.5" cy="12" r="1.7" />
        </svg>
      </button>
      <div className="rm-pop" id={panel} role="group" aria-label={`Actions for ${label}`} onClick={closeUnlessKept}>
        {children}
      </div>
    </div>
  );
}
