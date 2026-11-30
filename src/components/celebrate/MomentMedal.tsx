"use client";

import { useId } from "react";
import { Announce, Obj, Shadow, useAfter, withReplay } from "./parts";

const LOOK = {
  1: { fill: "var(--a-gold)", light: "var(--a-gold-light)", word: "1st" },
  2: { fill: "var(--a-silver)", light: "var(--a-silver-light)", word: "2nd" },
  3: { fill: "var(--a-bronze)", light: "var(--a-bronze-light)", word: "3rd" },
} as const;

/**
 * Medal won (about 1.6 seconds): a medal on a ribbon swings in from above and settles like a pendulum, with the ribbon
 * following a beat behind the disc. One flat light sweep crosses it, then "2nd place this week" appears.
 * `place` is 1, 2 or 3. Change `play` to run it again; pass `onReplay` to make the medal a Play again button.
 */
function MomentMedalInner({ place = 2, week = "this week", onDone, calm, onReplay }: { place?: 1 | 2 | 3; week?: string; onDone?: () => void; calm?: boolean; play?: number; onReplay?: () => void }) {
  useAfter(1700, onDone);
  const clip = useId();
  const look = LOOK[place];
  const text = `${look.word} place ${week}`;
  return (
    <div className={`mo-wrap mo-medal-wrap${calm ? " mo-calm" : ""}`}>
      <Announce text={text} />
      <Obj onReplay={onReplay}>
        <svg viewBox="0 0 120 160" width="104" height="139" aria-hidden="true" focusable="false" className="mo-medal-svg">
          <defs>
            <clipPath id={clip}>
              <circle cx="60" cy="98" r="30" />
            </clipPath>
          </defs>
          <g className="mo-swing mo-ribbon mo-a">
            <path d="M38 0h22l14 80H52z" fill="var(--a-blue)" />
            <path d="M82 0H60L46 80h22z" fill="var(--a-blue-edge)" />
          </g>
          <g className="mo-swing mo-disc mo-a">
            <circle cx="60" cy="98" r="32" fill={look.fill} />
            <circle cx="60" cy="98" r="24" fill={look.light} />
            <path d="M40.7 75 A30 30 0 0 1 79.3 75" fill="none" stroke={look.light} strokeWidth="1.2" strokeLinecap="round" />
            <text x="60" y="108" textAnchor="middle" fontSize="28" fill={look.fill} style={{ fontFamily: "var(--font-game)", fontWeight: 500 }}>
              {place}
            </text>
            <g clipPath={`url(#${clip})`}>
              <rect className="mo-sweep" x="-16" y="60" width="14" height="76" fill="#fff" opacity="0.55" />
            </g>
          </g>
        </svg>
        <Shadow className="mo-medal-shadow" />
      </Obj>
      <p className="mo-line mo-a a-title a-title-md" style={{ ["--d" as string]: "1150ms" }}>
        {text}
      </p>
    </div>
  );
}

export const MomentMedal = withReplay(MomentMedalInner, "MomentMedal");
