"use client";

import { useEffect, useRef, useState } from "react";
import { Announce } from "@/components/celebrate/parts";

/**
 * Every press plays the feedback again: the clipboard flips to a check at once (before the browser has finished
 * copying), a "Copied" pill slides out and fades, and pressing again while it shows gives the check a small pop.
 * If the copy fails, the check is taken back and the button says so.
 */
function useCopied(onDone?: () => void) {
  const [s, setS] = useState({ on: false, failed: false, n: 0, pop: 0 });
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const run = async (fn: () => Promise<boolean>) => {
    window.clearTimeout(timer.current);
    setS((x) => ({ on: true, failed: false, n: x.n + 1, pop: x.on ? (x.pop === 1 ? 2 : 1) : 0 }));
    timer.current = window.setTimeout(() => setS((x) => ({ ...x, on: false })), 1700);
    const ok = await fn().catch(() => false);
    if (ok) {
      onDone?.();
      return;
    }
    window.clearTimeout(timer.current);
    setS((x) => ({ ...x, on: false, failed: true }));
    timer.current = window.setTimeout(() => setS((x) => ({ ...x, failed: false })), 2200);
  };
  return [s, run] as const;
}

type CopyState = { on: boolean; failed: boolean; n: number; pop: number };

/** The clipboard that flips to a check, with the "Copied" pill and the spoken confirmation. */
function CopyFace({ s, label, failedLabel, up, said }: { s: CopyState; label: string; failedLabel?: string; up?: boolean; said: string }) {
  return (
    <>
      <span className="sm-copy-icon tt-copy-icon" aria-hidden="true">
        <svg className="sm-copy-clip" viewBox="0 0 24 24" width="20" height="20" focusable="false">
          <rect x="5" y="4.5" width="14" height="16.5" rx="3" fill="none" stroke="currentColor" strokeWidth="2.2" />
          <rect x="8.5" y="2.5" width="7" height="4" rx="1.6" fill="currentColor" />
        </svg>
        <svg className={`sm-copy-tick${s.pop ? ` sm-pop-${s.pop}` : ""}`} viewBox="0 0 24 24" width="20" height="20" focusable="false">
          <path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      {s.failed && failedLabel ? failedLabel : label}
      {s.on && (
        <span className={`sm-pill${up ? " tt-pill-up" : ""}`} key={s.n} aria-hidden="true">
          Copied
        </span>
      )}
      {s.on && <Announce key={s.n} text={said} delay={0} />}
    </>
  );
}


export function CopyTextButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [s, run] = useCopied();
  return (
    <button
      type="button"
      className={`btn btn-sm sm-copy tt-copy ${s.on ? "done" : ""}`}
      data-on={s.on ? "" : undefined}
      onClick={() =>
        run(async () => {
          await navigator.clipboard.writeText(text);
          return true;
        })
      }
    >
      <CopyFace s={s} label={label} failedLabel="Try again" up said="Copied" />
    </button>
  );
}
