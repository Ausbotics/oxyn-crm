"use client";

import { Announce, Obj, useAfter, withReplay } from "./parts";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function Flame() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false" className="cel-flame">
      <path d="M12 2c1 3.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2 .9-3.4 2-4.5.2 1.6 1 2.4 1.8 2.6C10 8.5 10.5 5 12 2z" fill="#fff" />
    </svg>
  );
}

/**
 * Streak kept (about 1.1 seconds): today's circle fills orange with a small bounce, the flame wiggles once and
 * flickers once more softly, and "7-day streak" appears. `days` is the new streak length (the last 7 days are shown).
 * Change `play` to run it again; pass `onReplay` to make today's flame a Play again button.
 */
function StreakKeptInner({ days, onDone, calm, onReplay }: { days: number; onDone?: () => void; calm?: boolean; play?: number; onReplay?: () => void }) {
  useAfter(1300, onDone);
  const today = Math.max(0, Math.min(6, days - 1));
  return (
    <div className={`cel-streak${calm ? " cel-calm" : ""}`}>
      <Announce text={`${days}-day streak kept`} />
      <ul className="cel-days a-list">
        {DAYS.map((d, i) => {
          const dot = (
            <>
              <span className="cel-day-dot">{i <= today ? <Flame /> : null}</span>
              <span className="cel-day-name">{d}</span>
            </>
          );
          return i === today ? (
            <li key={d} className="cel-today">
              <Obj onReplay={onReplay} className="cel-obj-col">
                {dot}
              </Obj>
            </li>
          ) : (
            <li key={d} className={i < today ? "cel-on" : ""} aria-hidden="true">
              {dot}
            </li>
          );
        })}
      </ul>
      <p className="cel-line a-title a-title-md" style={{ animationDelay: "650ms" }}>
        {days}-day streak
      </p>
    </div>
  );
}

export const StreakKept = withReplay(StreakKeptInner, "StreakKept");
