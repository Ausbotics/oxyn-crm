import { MoveMark } from "./MoveMark";
import { PlaceMark } from "./PlaceMark";
import { LeagueBadge } from "@/components/league/LeagueBadge";
import type { Move } from "@/lib/game";

export type RankRow = {
  id: string;
  name: string;
  hue: string;
  position: number;
  points: number;
  sent: number;
  leadEmails: number;
  /** Their league step, from all-time points. */
  level: number;
  move: Move;
};

/**
 * The ranked list: one row per person, most points first. Ties share a place (two people on 1st both show 1st).
 * Your own row is "You", with a blue wash and a blue line. Each person keeps one colour for their avatar.
 */
export function Ranking({
  rows,
  meId,
  showMoves,
  anyPoints,
  periodLabel,
  raceLabel,
  alone,
}: {
  rows: RankRow[];
  meId: string;
  showMoves: boolean;
  anyPoints: boolean;
  periodLabel: string;
  /** The page's title for this race ("This week's race"), so the empty state names it the same way. */
  raceLabel: string;
  alone: boolean;
}) {
  if (!anyPoints) {
    return (
      <div className="a-card a-card-pad lb-empty">
        <h2 className="a-title a-title-md">No points yet</h2>
        <p>Nobody has logged an email in {raceLabel.toLowerCase()} yet. The first one logged puts its sender at the top.</p>
      </div>
    );
  }
  return (
    <>
      <ol className="lb-list" aria-label={`Ranking, ${periodLabel.toLowerCase()}`}>
        {rows.map((r) => {
          const me = r.id === meId;
          const none = r.points === 0;
          const name = me ? "You" : r.name;
          return (
            <li key={r.id} className={`a-row${me ? " a-me" : ""}${none && !me ? " a-muted" : ""}`} aria-current={me ? "true" : undefined}>
              <PlaceMark place={r.position} none={none} />
              <span className={`a-avatar a-c-${r.hue}`} aria-hidden="true">
                {(r.name.trim()[0] ?? "?").toUpperCase()}
              </span>
              <span className="a-row-main">
                <span className="a-row-title" title={r.name}>
                  {name}
                </span>
                <span className="lg-inline">
                  <LeagueBadge level={r.level} size={16} showTier={false} />
                </span>
              </span>
              {showMoves && !none && <MoveMark move={r.move} />}
              <span className="lb-pts a-num">
                {r.points}
                <span className="lb-pts-unit"> pts</span>
              </span>
            </li>
          );
        })}
      </ol>
      {alone && <p className="lb-note">It&apos;s just you so far. The board fills up as teammates join.</p>}
    </>
  );
}
