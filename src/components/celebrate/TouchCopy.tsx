"use client";

import { useEffect, useRef, useState } from "react";
import { Announce } from "./parts";

const SHOW_MS = 1700;

/**
 * Copy a link (about 0.6 seconds): the clipboard flips into a check that gives a small pop and a small
 * "Copied" pill slides out, then fades after 1.5 seconds. Every press plays it again, even while the pill is showing.
 * `onCopy` runs on each press. `calm` removes all movement.
 * Change `play` to press it for the person (the app can do this each time something is copied).
 */
export function TouchCopy({ calm, onCopy, play }: { calm?: boolean; onCopy?: () => void; play?: number }) {
  const [copied, setCopied] = useState(0);
  const [on, setOn] = useState(false);
  const [pop, setPop] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const press = () => {
    onCopy?.();
    if (on) setPop((p) => (p === 1 ? 2 : 1));
    setOn(true);
    setCopied((n) => n + 1);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOn(false), SHOW_MS);
  };
  const pressRef = useRef(press);
  pressRef.current = press;
  const seen = useRef(play);
  useEffect(() => {
    if (play === seen.current) return;
    seen.current = play;
    pressRef.current();
  }, [play]);
  return (
    <div className={`sm-root sm-copy-wrap${calm ? " sm-calm" : ""}`}>
      <span className="sm-anchor">
        <button type="button" className="a-btn a-btn-ghost sm-copy" data-on={on ? "" : undefined} onClick={press}>
          <span className="sm-copy-icon" aria-hidden="true">
            <svg className="sm-copy-clip" viewBox="0 0 24 24" width="20" height="20" focusable="false">
              <rect x="5" y="4.5" width="14" height="16.5" rx="3" fill="none" stroke="currentColor" strokeWidth="2.2" />
              <rect x="8.5" y="2.5" width="7" height="4" rx="1.6" fill="currentColor" />
            </svg>
            <svg className={`sm-copy-tick${pop ? ` sm-pop-${pop}` : ""}`} viewBox="0 0 24 24" width="20" height="20" focusable="false">
              <path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          Copy link
        </button>
        {on && (
          <span className="sm-pill" key={copied} aria-hidden="true">
            Copied
          </span>
        )}
      </span>
      {copied > 0 && <Announce key={copied} text="Link copied" delay={0} />}
    </div>
  );
}
