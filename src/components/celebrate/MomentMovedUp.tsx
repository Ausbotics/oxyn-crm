"use client";

import { Announce, Avatar, Obj, useAfter, withReplay, type AvatarHue } from "./parts";

const ROWS: { id: string; name: string; points: number; hue: AvatarHue }[] = [
  { id: "maya", name: "Maya", points: 148, hue: "pink" },
  { id: "you", name: "You", points: 131, hue: "blue" },
  { id: "dev", name: "Dev", points: 128, hue: "purple" },
  { id: "leo", name: "Leo", points: 96, hue: "teal" },
];

/** A place number that rolls like an odometer from `from` to `to`; the digits in between are a little faded. */
function Odo({ from, to }: { from: number; to: number }) {
  return (
    <span className="mo-odo">
      <span className="mo-odo-col mo-a">
        <span>{from}</span>
        <span>{to}</span>
      </span>
    </span>
  );
}

/**
 * Moved up the leaderboard (about 1.4 seconds): your row slides up past the person above and settles with a small
 * bounce, both place numbers roll over like an odometer, and a "+1 place" chip pops.
 * `from` is your old place (3), `to` the new one (2). Change `play` to run it again;
 * pass `onReplay` to make your row a Play again button.
 */
function MomentMovedUpInner({ from = 3, to = 2, onDone, calm, onReplay }: { from?: number; to?: number; onDone?: () => void; calm?: boolean; play?: number; onReplay?: () => void }) {
  useAfter(1500, onDone);
  const gained = Math.max(1, from - to);
  return (
    <div className={`mo-wrap${calm ? " mo-calm" : ""}`}>
      <Announce text={`You moved up to place ${to}`} />
      <ul className="mo-rank a-list">
        {ROWS.map((r, i) => {
          const me = r.id === "you";
          const dev = r.id === "dev";
          const place = i + 1;
          const row = (
            <div className={`mo-rank-row${me ? " mo-me mo-a mo-up" : dev ? " mo-a mo-down" : ""}`} aria-hidden="true">
              <span className="mo-place">{me ? <Odo from={from} to={to} /> : dev ? <Odo from={to} to={place} /> : place}</span>
              <Avatar name={r.name} hue={r.hue} />
              <span className="mo-rank-name">{r.name}</span>
              {me && <span className="mo-chip mo-a">+{gained} place</span>}
              <span className="mo-rank-pts">{r.points}</span>
            </div>
          );
          return me ? (
            <li key={r.id} className="mo-rank-item mo-rank-me">
              <Obj onReplay={onReplay} className="cel-obj-block">
                {row}
              </Obj>
            </li>
          ) : (
            <li key={r.id} className="mo-rank-item" aria-hidden="true">
              {row}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export const MomentMovedUp = withReplay(MomentMovedUpInner, "MomentMovedUp");
