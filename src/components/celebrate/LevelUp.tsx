"use client";

import { leagueFor } from "@/lib/game";
import { LevelMark } from "./LevelMark";
import { Announce, Obj, Rays, Shadow, useCount, withReplay } from "./parts";

/**
 * Moving up (about 1.6 seconds). Give it the new `level`; it works out the league from it.
 * - A new league (Bronze to Silver) is the full moment: the badge drops in with rays and sparkles, the name ticks
 *   from the old step to the new one, the bar fills and starts over, then "You reached Silver League" and the button.
 * - A step inside the same league (Silver III to Silver II) is lighter: the badge pops and the bar overflows, with
 *   no rays. Pass `full` to force either one.
 * `progress` is how far into the new step you are (0 to 1). `onDone` runs when the person presses Keep going.
 * Change `play` to run it again; pass `onReplay` to make the badge a Play again button.
 */
function LevelUpInner({ level, progress = 0.1, full, onDone, calm, onReplay }: { level: number; progress?: number; full?: boolean; onDone?: () => void; calm?: boolean; play?: number; onReplay?: () => void }) {
  const now = leagueFor(level);
  const before = leagueFor(Math.max(1, level - 1));
  const big = full ?? now.isNewLeague;
  const to = `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`;
  const line = big ? `You reached ${now.leagueName} League` : `You moved up to ${now.name}`;
  const ticked = useCount(0, 1, 380, 320, calm);
  return (
    <div className={`cel-level${calm ? " cel-calm" : ""}`}>
      <Announce text={line} />
      <div className="cel-badge-wrap">
        {big && <Rays color={`var(--lg-${now.league})`} />}
        {big && <Shadow className="cel-shadow-pop" />}
        <Obj onReplay={onReplay}>
          <span className="cel-pop">
            <LevelMark level={level} />
          </span>
        </Obj>
      </div>
      <p className={`cel-level-label a-num cel-count${ticked.landed ? " cel-landed" : ""}`} aria-hidden="true">
        {ticked.value ? now.name : before.name}
      </p>
      <div className="cel-bar" aria-hidden="true">
        <span className="cel-bar-fill" style={{ ["--from" as string]: "72%", ["--to" as string]: to }} />
      </div>
      <p className="cel-sub">{now.nextName ? `Next up: ${now.nextName}` : "You are at the top"}</p>
      <p className="cel-line a-title a-title-md" style={{ animationDelay: "1100ms" }}>
        {line}
      </p>
      <button type="button" className="a-btn cel-keep" style={{ animationDelay: "1300ms" }} onClick={onDone}>
        Keep going
      </button>
    </div>
  );
}

export const LevelUp = withReplay(LevelUpInner, "LevelUp");
