"use client";

import { useEffect, useRef, useState } from "react";
import { Announce } from "@/components/celebrate/parts";

const COPIED_MS = 1700;
const FAILED_MS = 2200;

const ICON = { viewBox: "0 0 24 24", width: 20, height: 20, focusable: false } as const;

export function CopyTextButton({
  text,
  label = "Copy",
}: {
  text: string;
  label?: string;
}) {
  // n re-keys the pill so it replays; pop alternates 1/2 so the tick restarts.
  const [s, setS] = useState({ on: false, failed: false, n: 0, pop: 0 });
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const flash = (patch: Partial<typeof s>, ms: number, reset: Partial<typeof s>) => {
    window.clearTimeout(timer.current);
    setS((x) => ({ ...x, ...patch }));
    timer.current = window.setTimeout(() => setS((x) => ({ ...x, ...reset })), ms);
  };

  const copy = async () => {
    setS((x) => ({ ...x, n: x.n + 1, pop: x.on ? (x.pop === 1 ? 2 : 1) : 0 }));
    flash({ on: true, failed: false }, COPIED_MS, { on: false });
    const ok = await navigator.clipboard.writeText(text).then(() => true, () => false);
    if (!ok) flash({ on: false, failed: true }, FAILED_MS, { failed: false });
  };

  return (
    <button
      type="button"
      className={`btn btn-sm sm-copy tt-copy ${s.on ? "done" : ""}`}
      data-on={s.on ? "" : undefined}
      onClick={copy}
    >
      <span className="sm-copy-icon tt-copy-icon" aria-hidden="true">
        <svg className="sm-copy-clip" {...ICON}>
          <rect x="5" y="4.5" width="14" height="16.5" rx="3" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <rect x="8.5" y="2.5" width="7" height="4" rx="1.6" fill="currentColor" />
        </svg>
        <svg className={`sm-copy-tick${s.pop ? ` sm-pop-${s.pop}` : ""}`} {...ICON}>
          <path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {s.failed ? "Try again" : label}
      {s.on && (
        <span className="sm-pill tt-pill-up" key={s.n} aria-hidden="true">
          Copied
        </span>
      )}
      {s.on && <Announce key={s.n} text="Copied" delay={0} />}
    </button>
  );
}
