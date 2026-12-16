"use client";

import { useEffect, useRef, useState } from "react";
import { Announce } from "@/components/celebrate/parts";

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
        <span className={`sm-pill${up ? " tt-pill-up" : ""}`} key={`pill-${s.n}`} aria-hidden="true">
          Copied
        </span>
      )}
      {s.on && <Announce key={`say-${s.n}`} text={said} delay={0} />}
    </>
  );
}


export function CopyTextButton({ text, label = "Copy", onCopy, className = "btn btn-sm", tip }: { text: string; label?: string; onCopy?: () => void; className?: string; tip?: string }) {
  const [s, run] = useCopied();
  return (
    <button
      type="button"
      className={`${className} sm-copy tt-copy ${s.on ? "done" : ""}`}
      data-on={s.on ? "" : undefined}
      title={tip}
      onClick={() => {
        onCopy?.();
        run(async () => {
          await navigator.clipboard.writeText(text);
          return true;
        });
      }}
    >
      <CopyFace s={s} label={label} failedLabel="Try again" up said="Copied" />
    </button>
  );
}

/** A small icon-only copy button, for sitting beside a value such as an email address. */
export function CopyIconButton({ text, label = "Copy", className }: { text: string; label?: string; className?: string }) {
  const [s, run] = useCopied();
  return (
    <button
      type="button"
      className={`copy-ico sm-copy tt-copy${className ? ` ${className}` : ""}`}
      data-on={s.on ? "" : undefined}
      aria-label={s.failed ? `${label}: try again` : label}
      title={s.failed ? "Couldn't copy, try again" : label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        run(async () => {
          await navigator.clipboard.writeText(text);
          return true;
        });
      }}
    >
      <CopyFace s={s} label="" up said="Copied" />
    </button>
  );
}
