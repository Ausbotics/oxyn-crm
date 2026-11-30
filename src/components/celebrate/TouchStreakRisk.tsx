"use client";

import { useEffect, useRef, useState } from "react";
import { Announce, restartAnimations } from "./parts";

/**
 * Streak at risk (about 1.2 seconds): the flame takes one slow breath and flickers softly, a gentle orange line fades
 * in, and the button gives one tiny wiggle. Nothing loops by itself, but every press of the button (or a change of
 * `play`) plays the whole thing once more, cleanly. `calm` makes the line simply fade in.
 */
export function TouchStreakRisk({ days = 6, calm, onLog, play }: { days?: number; calm?: boolean; onLog?: () => void; play?: number }) {
  const line = `Send one email today to keep your ${days}-day streak`;
  const [went, setWent] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const replay = () => restartAnimations(root.current);
  const replayRef = useRef(replay);
  replayRef.current = replay;
  const seen = useRef(play);
  useEffect(() => {
    if (play === seen.current) return;
    seen.current = play;
    replayRef.current();
  }, [play]);
  return (
    <div className={`sm-root sm-risk${calm ? " sm-calm" : ""}`} ref={root}>
      <Announce text={line} delay={300} />
      <span className="sm-flame" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="30" height="30" focusable="false">
          <path d="M12 2c1 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2 .9-3.4 2-4.5.2 1.6 1 2.4 1.8 2.6C10 8.5 10.5 5 12 2z" fill="#fff" />
        </svg>
      </span>
      <p className="sm-nudge">{line}</p>
      <button
        type="button"
        className="a-btn sm-track"
        onClick={() => {
          onLog?.();
          replay();
          setWent((n) => n + 1);
        }}
      >
        Log an email
      </button>
      {went > 0 && <Announce key={went} text="Opening the email form" delay={0} />}
    </div>
  );
}
