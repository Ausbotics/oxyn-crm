"use client";

import { Announce, Avatar, Count, Obj, useAfter, withReplay } from "./parts";

/**
 * Points earned (about 1.2 seconds): a small "+4" chip floats up from the email row and fades,
 * and the total counts up from `from` to `to`, ending with one small tick.
 * Change `play` to run it again; pass `onReplay` to make the row a Play again button.
 */
function PointsPopInner({ from, to, row = "Proposal for Acme", onDone, calm, onReplay }: { from: number; to: number; row?: string; onDone?: () => void; calm?: boolean; play?: number; onReplay?: () => void }) {
  useAfter(1300, onDone);
  const by = to - from;
  return (
    <div className={`cel-points${calm ? " cel-calm" : ""}`}>
      <Announce text={`${by} ${by === 1 ? "point" : "points"} added. You now have ${to}.`} />
      <Obj onReplay={onReplay} className="cel-obj-block">
        <div className="cel-row">
          <Avatar name="Priya" hue="teal" />
          <span className="cel-row-text">
            <b>{row}</b>
            <span>Marked as sent</span>
          </span>
          <span className="cel-chip a-num" aria-hidden="true">
            +{by}
          </span>
        </div>
      </Obj>
      <p className="cel-total a-num" aria-hidden="true">
        <Count from={from} to={to} delay={450} duration={650} calm={calm} />
        <span className="cel-total-unit">points</span>
      </p>
    </div>
  );
}

export const PointsPop = withReplay(PointsPopInner, "PointsPop");
