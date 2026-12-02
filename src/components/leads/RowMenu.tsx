"use client";

import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";

/**
 * A lead's "⋯" button and the panel it opens: the quieter actions (lock, share, edit, see email, unlock, delete) so only one
 * button stays out on the row. The items stay mounted while it is closed (just hidden), so a pop-up an
 * item opened (Edit's dialog) keeps working. A click on an item closes the menu, except inside an
 * element marked `data-keep-open` (Share's panel, a two-click confirm). It is a plain show / hide panel, not an
 * ARIA menu: its contents are buttons, links and forms, which Tab reaches in order, so no arrow keys are promised.
 */
export function RowMenu({ label, children, tour }: { label: string; children: ReactNode; tour?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const panel = useId();

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      const t = e.target as Element;
      if (!root.current?.contains(t) && !t.closest?.("dialog")) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      root.current?.querySelector<HTMLButtonElement>(".rm-btn")?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const closeUnlessKept = (e: MouseEvent) => {
    const t = e.target as Element;
    if (t.closest("dialog")) return; // clicks inside a dialog an item opened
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
