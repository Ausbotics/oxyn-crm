"use client";

import { useEffect, useRef, useState } from "react";
import { POINTS_SENT } from "@/lib/game";
import { Announce, restartAnimations } from "./parts";

/**
 * Mark as sent (about 0.9 seconds): the button squashes, its words turn into a check mark that draws itself,
 * it turns green, and a small "+1" floats off it. Every press plays it, also while it is already done
 * (it starts over cleanly). A quiet Reset puts the button back. `calm` removes all movement.
 * Change `play` to press it for the person (the app can do this each time an email is marked as sent).
 */
export function TouchSent({ calm, onSent, play }: { calm?: boolean; onSent?: () => void; play?: number }) {
  const [done, setDone] = useState(false);
  const [n, setN] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const press = () => {
    if (done) restartAnimations(root.current);
    setDone(true);
    setN((x) => x + 1);
    onSent?.();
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
    <div className={`sm-root sm-sent-wrap${calm ? " sm-calm" : ""}`} ref={root}>
      <span className="sm-anchor">
        <button
          type="button"
          className="a-btn a-btn-lg sm-sent"
          data-done={done ? "" : undefined}
          aria-pressed={done}
          aria-label={done ? "Marked as sent" : "I've sent it"}
          onClick={press}
        >
          <span className="sm-sent-label" aria-hidden="true">I&apos;ve sent it</span>
          <svg className="sm-sent-check" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
            <path d="M5 12.5l4.5 4.5L19 7" pathLength={1} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        {done && (
          <span className="sm-plus" key={n} aria-hidden="true">
            +{POINTS_SENT}
          </span>
        )}
      </span>
      {done && <Announce key={n} text={`Marked as sent. Plus ${POINTS_SENT} point.`} delay={0} />}
      <button type="button" className="sm-reset" data-show={done ? "" : undefined} tabIndex={done ? 0 : -1} aria-hidden={!done} onClick={() => setDone(false)}>
        Reset
      </button>
    </div>
  );
}
