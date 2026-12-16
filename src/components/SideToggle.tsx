"use client";

import { useRef, useState, type MutableRefObject } from "react";
import { IconLayoutSidebarLeftCollapse, IconLayoutSidebarLeftExpand } from "@tabler/icons-react";
import { hasConsentClient } from "@/lib/client/consent";

// Keep in step with the --side-w transition and the label fade in shell.css.
const WIDTH_MS = 280;
const FADE_MS = 140;
// The collapsed width; keep in step with --side-w for [data-side="closed"] in shell.css.
const RAIL = "64px";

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
      shell.style.setProperty("--side-w", RAIL);
      window.setTimeout(() => {
        shell.dataset.side = "closed";
        shell.style.removeProperty("--side-w");
        done();
      }, WIDTH_MS);
    }, FADE_MS);
  } else {
    shell.style.setProperty("--side-w", RAIL);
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
      {closed ? <IconLayoutSidebarLeftExpand size={18} stroke={1.7} aria-hidden="true" /> : <IconLayoutSidebarLeftCollapse size={18} stroke={1.7} aria-hidden="true" />}
    </button>
  );
}
