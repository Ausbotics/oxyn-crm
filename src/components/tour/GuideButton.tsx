"use client";

import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent, type ReactNode } from "react";
import type { TaskGuide } from "./types";

/**
 * The "Guide" control in a page header. With only the overview it is one quiet button;
 * with task guides it opens a small menu ("Page overview" + each task).
 * With `actions` it becomes the page's "⋯" menu: the page's secondary actions first, then the guides.
 * A click on an action closes the menu, except inside an element marked `data-keep-open` (a two-click confirm).
 */
export function GuideButton({
  tour,
  guides = [],
  actions,
}: {
  tour: { start: () => void; run: (steps: TaskGuide["steps"]) => void };
  guides?: TaskGuide[];
  actions?: ReactNode;
}) {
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

  if (actions) {
    const closeUnlessKept = (e: ReactMouseEvent) => {
      if (!(e.target as Element).closest("[data-keep-open]")) setOpen(false);
    };
    return (
      <div className="guide-wrap" ref={box}>
        <button type="button" className="guide-btn guide-dots" aria-haspopup="menu" aria-expanded={open} aria-label="More actions and guides" data-tip="More" onClick={() => setOpen((o) => !o)}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
            <circle cx="5.5" cy="12" r="1.7" />
            <circle cx="12" cy="12" r="1.7" />
            <circle cx="18.5" cy="12" r="1.7" />
          </svg>
        </button>
        {open && (
          <div className="guide-menu" role="menu">
            <div className="guide-menu-acts" onClick={closeUnlessKept}>
              {actions}
            </div>
            <div className="guide-menu-sep" role="separator" />
            <div className="guide-menu-label" aria-hidden="true">
              Guides
            </div>
            <button type="button" role="menuitem" onClick={() => (setOpen(false), tour.start())}>
              {icon}
              Page overview
            </button>
            {guides.map((g) => (
              <button key={g.label} type="button" role="menuitem" className="guide-menu-sub" onClick={() => (setOpen(false), tour.run(g.steps))}>
                {g.label}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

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
