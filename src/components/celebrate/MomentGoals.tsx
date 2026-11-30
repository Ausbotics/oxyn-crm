"use client";

import { Announce, Obj, Shadow, useAfter, withReplay } from "./parts";

const GOALS = ["Log 3 emails", "Take 1 lead", "Follow up on time"];
const COINS = [
  { dx: -54, dy: 26, kind: "coin" },
  { dx: -22, dy: 34, kind: "star" },
  { dx: 22, dy: 34, kind: "coin" },
  { dx: 54, dy: 26, kind: "star" },
];

function Check() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
      <path d="M3.5 8.5l3 3 6-6.5" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Daily goals complete (about 1.8 seconds): three goal bars fill one after another and tick, then a chest
 * bounces, its lid hops open and wobbles once, and a few coins and stars hop out and settle. Then "All of today's goals done".
 * Change `play` to run it again; pass `onReplay` to make the chest a Play again button.
 */
function MomentGoalsInner({ onDone, calm, onReplay }: { onDone?: () => void; calm?: boolean; play?: number; onReplay?: () => void }) {
  useAfter(1900, onDone);
  return (
    <div className={`mo-wrap${calm ? " mo-calm" : ""}`}>
      <Announce text="All of today's goals done" delay={1400} />
      <ul className="mo-goals a-list" aria-hidden="true">
        {GOALS.map((g, i) => (
          <li key={g} className="mo-goal" style={{ ["--i" as string]: i }}>
            <span className="mo-goal-name">{g}</span>
            <span className="mo-track">
              <span className="mo-fill mo-a" />
            </span>
            <span className="mo-tick mo-a">
              <Check />
            </span>
          </li>
        ))}
      </ul>
      <div className="mo-chest-zone">
        <Shadow className="mo-chest-shadow" />
        {COINS.map((c, i) => (
          <span key={i} className="mo-coin-sh mo-a" aria-hidden="true" style={{ ["--dx" as string]: `${c.dx}px`, ["--dy" as string]: `${c.dy}px`, ["--k" as string]: i }} />
        ))}
        {COINS.map((c, i) => (
          <span key={i} className={`mo-coin mo-coin-${c.kind} mo-a`} aria-hidden="true" style={{ ["--dx" as string]: `${c.dx}px`, ["--dy" as string]: `${c.dy}px`, ["--k" as string]: i }} />
        ))}
        <Obj onReplay={onReplay} className="mo-chest-obj">
          <svg viewBox="0 0 80 64" width="80" height="64" focusable="false" aria-hidden="true" className="mo-chest mo-a">
            <rect x="8" y="30" width="64" height="30" rx="6" fill="var(--a-orange)" />
            <rect x="8" y="52" width="64" height="8" rx="4" fill="var(--a-orange-edge)" />
            <rect x="34" y="34" width="12" height="12" rx="3" fill="var(--a-yellow)" />
            <path d="M12 30h56v4H12z" fill="var(--a-orange-edge)" />
            <path d="M16 31.5 H28" stroke="var(--cel-orange-hi)" strokeWidth="1" strokeLinecap="round" />
            <g className="mo-lid mo-a">
              <path d="M8 30v-8a10 10 0 0 1 10-10h44a10 10 0 0 1 10 10v8z" fill="var(--a-orange-edge)" />
              <rect x="8" y="24" width="64" height="6" fill="var(--a-yellow-edge)" />
            </g>
          </svg>
        </Obj>
      </div>
      <p className="mo-line mo-a a-title a-title-md" style={{ ["--d" as string]: "1400ms" }}>
        All of today&apos;s goals done
      </p>
    </div>
  );
}

export const MomentGoals = withReplay(MomentGoalsInner, "MomentGoals");
