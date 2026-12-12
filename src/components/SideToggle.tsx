"use client";

import { useRef, useState, type MutableRefObject } from "react";
import { hasConsentClient } from "@/lib/client/consent";

// Keep in step with the --side-w transition and the label fade in shell.css.
const WIDTH_MS = 280;
const FADE_MS = 140;

/** Close: fade the labels, then narrow. Open: widen, then fade the labels in. The compact layout only applies once narrow. */
function animateSide(shell: HTMLElement, next: "open" | "closed", busy: MutableRefObject<boolean>) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    shell.dataset.side = next;
    return;
  }
  busy.current = true;
  shell.dataset.sideAnim = "";
  const done = () => {
    delete shell.dataset.sideAnim;
    busy.current = false;
  };
  if (next === "closed") {
    window.setTimeout(() => {
      shell.style.setProperty("--side-w", "60px");
      window.setTimeout(() => {
        shell.dataset.side = "closed";
        shell.style.removeProperty("--side-w");
        done();
      }, WIDTH_MS);
    }, FADE_MS);
  } else {
    shell.style.setProperty("--side-w", "60px");
    shell.dataset.side = "open";
    void shell.offsetWidth;
    shell.style.removeProperty("--side-w");
    window.setTimeout(done, WIDTH_MS);
  }
}

export function SideToggle({ closed: startClosed = false }: { closed?: boolean }) {
  const [closed, setClosed] = useState(startClosed);
  const busy = useRef(false);
  const label = closed ? "Show menu" : "Hide menu";
  return (
    <button
      type="button"
      className="btn btn-quiet side-toggle"
      aria-label={label}
      aria-expanded={!closed}
      data-tip={label}
      onClick={() => {
        const shell = document.querySelector<HTMLElement>(".shell");
        if (!shell || busy.current) return;
        const next = shell.dataset.side === "closed" ? "open" : "closed";
        setClosed(next === "closed");
        animateSide(shell, next, busy);
        if (hasConsentClient("preferences")) {
          const secure = window.location.protocol === "https:" ? "; secure" : "";
          document.cookie = `oxyn_side=${next}; path=/; max-age=31536000; samesite=lax${secure}`;
        }
      }}
    >
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
        <path d="M9.5 4.5v15" />
      </svg>
    </button>
  );
}
