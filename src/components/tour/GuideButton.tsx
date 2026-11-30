"use client";

import { useEffect, useRef, useState } from "react";
import type { TaskGuide } from "./types";

/**
 * The "Guide" control in a page header. With only the overview it is one quiet button;
 * with task guides it opens a small menu ("Page overview" + each task).
 */
export function GuideButton({ tour, guides = [] }: { tour: { start: () => void; run: (steps: TaskGuide["steps"]) => void }; guides?: TaskGuide[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const icon = (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" />
      <path d="M9.6 9.3a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.6" />
      <circle cx="12" cy="17.2" r=".6" fill="currentColor" />
    </svg>
  );

  if (!guides.length) {
    return (
      <button type="button" className="guide-btn" onClick={tour.start} data-tip="A short tour of this page" aria-label="Show a short tour of this page">
        {icon}
        <span>Guide</span>
      </button>
    );
  }

  return (
    <div className="guide-wrap" ref={box}>
      <button type="button" className="guide-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} data-tip="Tours and how-tos for this page">
        {icon}
        <span>Guide</span>
      </button>
      {open && (
        <div className="guide-menu" role="menu">
          <button type="button" role="menuitem" onClick={() => (setOpen(false), tour.start())}>
            Page overview
          </button>
          <div className="guide-menu-sep" role="separator" />
          {guides.map((g) => (
            <button key={g.label} type="button" role="menuitem" onClick={() => (setOpen(false), tour.run(g.steps))}>
              {g.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
