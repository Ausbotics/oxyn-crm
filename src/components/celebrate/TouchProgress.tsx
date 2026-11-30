"use client";

import { useEffect, useRef, useState } from "react";
import { Announce, Count } from "./parts";

function Spark() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
      <path d="M12 1.5c.9 5.6 3.4 8.6 9.5 10.5-6.1 1.9-8.6 4.9-9.5 10.5C11.1 16.9 8.6 13.9 2.5 12 8.6 10.1 11.1 7.1 12 1.5z" fill="var(--a-yellow)" stroke="var(--a-yellow-edge)" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Progress bar step (about 0.7 seconds per press): the bar grows with a small springy overshoot, a yellow
 * spark pops at its tip and the numbers count up. When the bar is full, the next press (or the quiet Reset) starts
 * it over, so it can be shown every time. `calm` makes it an instant change.
 * Change `play` to press it for the person (the app can do this each time points are earned).
 */
export function TouchProgress({ now = 12, next = 20, step = 4, calm, play }: { now?: number; next?: number; step?: number; calm?: boolean; play?: number }) {
  const [s, setS] = useState({ from: now, to: now, presses: 0, instant: false });
  const [said, setSaid] = useState({ n: 0, text: "" });
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const full = s.to >= next;
  const pct = Math.min(100, (s.to / next) * 100);

  const add = () => {
    window.clearTimeout(timer.current);
    if (full) {
      // Start over: jump back to the beginning, then take the first step on the next beat.
      setS({ from: now, to: now, presses: 0, instant: true });
      timer.current = window.setTimeout(() => {
        const to = Math.min(next, now + step);
        setS({ from: now, to, presses: 1, instant: false });
        setSaid((x) => ({ n: x.n + 1, text: `Added ${to - now} points, ${to} of ${next}` }));
      }, 50);
      return;
    }
    const to = Math.min(next, s.to + step);
    setS({ from: s.to, to, presses: s.presses + 1, instant: false });
    setSaid((x) => ({ n: x.n + 1, text: to >= next ? `Bar is full, ${to} of ${next}` : `Added ${to - s.to} points, ${to} of ${next}` }));
  };
  const reset = () => {
    window.clearTimeout(timer.current);
    setS({ from: now, to: now, presses: 0, instant: true });
  };
  const addRef = useRef(add);
  addRef.current = add;
  const seen = useRef(play);
  useEffect(() => {
    if (play === seen.current) return;
    seen.current = play;
    addRef.current();
  }, [play]);

  return (
    <div className={`sm-root sm-prog${calm ? " sm-calm" : ""}`}>
      <p className="sm-prog-nums">
        <b>
          <Count from={s.from} to={s.to} delay={0} duration={600} calm={calm} />
        </b>{" "}
        / {next} points
      </p>
      <div className="sm-prog-wrap">
        <div className="sm-prog-bar" role="progressbar" aria-label="Points toward the next level" aria-valuemin={0} aria-valuemax={next} aria-valuenow={s.to}>
          <div className="sm-prog-fill" data-instant={s.instant ? "" : undefined} style={{ width: `${pct}%` }} />
        </div>
        {s.presses > 0 && !full && (
          <span className="sm-spark" key={s.presses} style={{ left: `${pct}%` }} aria-hidden="true">
            <Spark />
          </span>
        )}
      </div>
      <button type="button" className="a-btn" onClick={add}>
        {full ? "Start again" : `Add ${step} points`}
      </button>
      <button type="button" className="sm-reset" data-show={full ? "" : undefined} tabIndex={full ? 0 : -1} aria-hidden={!full} onClick={reset}>
        Reset
      </button>
      {said.n > 0 && <Announce key={said.n} text={said.text} delay={0} />}
    </div>
  );
}
