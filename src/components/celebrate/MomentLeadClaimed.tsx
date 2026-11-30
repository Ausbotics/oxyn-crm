"use client";

import { Announce, Avatar, Obj, Shadow, useAfter, withReplay } from "./parts";

/**
 * Lead claimed (about 1.1 seconds): an orange "Held for you" stamp thumps onto a lead row and squashes a little,
 * a lock closes its shackle with a small overshoot, then "Yours for 2 days". `days` is how long the hold lasts.
 * Change `play` to run it again; pass `onReplay` to make the lead row a Play again button.
 */
function MomentLeadClaimedInner({ days, lead = "Northwind Traders", contact = "Maria Lopez", onDone, calm, onReplay }: { days: number; lead?: string; contact?: string; onDone?: () => void; calm?: boolean; play?: number; onReplay?: () => void }) {
  useAfter(1200, onDone);
  const text = `Yours for ${days} ${days === 1 ? "day" : "days"}`;
  return (
    <div className={`mo-wrap${calm ? " mo-calm" : ""}`}>
      <Announce text={`Lead claimed. ${text}`} />
      <Obj onReplay={onReplay} className="cel-obj-block mo-lead-obj">
        <div className="mo-lead" aria-hidden="true">
          <Avatar name={contact} hue="purple" className="mo-av-lg" />
          <span className="mo-lead-text">
            <b>{lead}</b>
            <span>{contact}</span>
          </span>
          <svg viewBox="0 0 24 24" width="26" height="26" focusable="false" className="mo-lock">
            <path className="mo-shackle mo-a" d="M7.5 11V8a4.5 4.5 0 0 1 9 0v3" fill="none" stroke="var(--a-orange-edge)" strokeWidth="2.6" strokeLinecap="round" />
            <rect x="4.5" y="11" width="15" height="10.5" rx="3" fill="var(--a-orange)" />
            <circle cx="12" cy="16" r="1.6" fill="var(--a-orange-edge)" />
          </svg>
          <Shadow className="mo-stamp-shadow" />
          <span className="mo-stamp mo-a">Held for you</span>
        </div>
      </Obj>
      <p className="mo-line mo-a a-title a-title-md" style={{ ["--d" as string]: "700ms" }}>
        {text}
      </p>
    </div>
  );
}

export const MomentLeadClaimed = withReplay(MomentLeadClaimedInner, "MomentLeadClaimed");
