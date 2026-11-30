import type { CSSProperties } from "react";
import { LeagueBadge } from "@/components/league/LeagueBadge";
import { LADDER } from "./content";
import { DitherEdge } from "./DitherEdge";
import { CheckGlyph } from "./Icons";
import { LeagueRace } from "./LeagueRace";

const WEEK = [
  { d: "Mon", on: true },
  { d: "Tue", on: true },
  { d: "Wed", on: true },
  { d: "Thu", on: true },
  { d: "Fri", on: true },
  { d: "Sat", on: false },
  { d: "Sun", on: false },
];

/**
 * The game. The one place on the page that wears the bright colours: a full-width blue field, like the level
 * card on the app's home page. The one rule and the streak sit beside a week's race, and the league badges run
 * across the bottom.
 */
export function LeagueSection() {
  return (
    <section id="league" className="ld-field ld-rises" aria-labelledby="league-title">
      <DitherEdge className="ld-edge-league" phase={0.6} />
      <div className="ld-wrap">
        <div className="ld-split-head">
          <h2 id="league-title" className="ld-h2">
            <span className="ld-line">Sending is a grind.</span> <span className="ld-line">So we keep score.</span>
          </h2>
          <p className="ld-lead">
            A point for every email you send, and more when it&apos;s to a lead. A fresh race every week, and a small
            celebration when you move up. Then it gets out of your way.
          </p>
        </div>

        <div className="ld-game">
          <div className="ld-game-rules">
            <p className="ld-score ld-score-blue">
              <b>+1</b>
              <span>Every email you send is one point. Two more when it&apos;s to someone from the lead list.</span>
            </p>
            <div className="ld-streak">
              <h3 className="ld-h3">A streak that respects weekends</h3>
              <ol className="ld-days" aria-label="A five day streak, Monday to Friday. Saturday and Sunday do not count.">
                {WEEK.map((w, i) => (
                  <li key={w.d} className={w.on ? "ld-day-on" : undefined} style={{ "--i": i } as CSSProperties}>
                    <span>{w.on && <CheckGlyph />}</span>
                    {w.d}
                  </li>
                ))}
              </ol>
              <p className="ld-field-note">Send one email each working day to keep it going.</p>
            </div>
          </div>

          <div className="ld-game-board">
            <LeagueRace />
          </div>
        </div>

        <div className="ld-ladder">
          <div className="ld-ladder-copy">
            <h3 className="ld-h3">Bronze to Legend</h3>
            <p className="ld-field-note">
              Twenty levels across eight leagues. Your league comes from every point you have ever earned, and it never goes down.
            </p>
          </div>
          <ul>
            {LADDER.map((l, i) => (
              <li key={l.name} style={{ "--i": i } as CSSProperties}>
                <span className="ld-ladder-tile">
                  <LeagueBadge level={l.level} size={34} showTier={false} decorative />
                </span>
                {l.name}
              </li>
            ))}
          </ul>
        </div>
        <p className="ld-example ld-on-field">An example week. The names are made up.</p>
      </div>
    </section>
  );
}
