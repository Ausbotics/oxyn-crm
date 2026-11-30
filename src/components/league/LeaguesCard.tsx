import { LEAGUES, leagueFor } from "@/lib/game";
import { LeagueBadge } from "./LeagueBadge";

/** The eight leagues in a row: the ones you have passed in colour, yours marked, the ones ahead greyed. Links nowhere. */
export function LeaguesCard({ level }: { level: number }) {
  const mine = leagueFor(level);
  return (
    <section className="a-card a-card-pad lg-card" aria-labelledby="leagues-title" data-tour="lb-leagues">
      <h2 id="leagues-title" className="a-title a-title-md">
        Leagues
      </h2>
      <p className="lb-note">You are in {mine.name}. Climb through three steps in each league.</p>
      <ol className="lg-path">
        {LEAGUES.map((L, i) => {
          const state = i < mine.leagueIndex ? "passed" : i === mine.leagueIndex ? "reached" : "later";
          const shown = state === "reached" ? level : L.firstLevel;
          return (
            <li key={L.id} className="lg-step" data-state={state} aria-current={state === "reached" ? "step" : undefined}>
              <LeagueBadge level={shown} size={48} showTier={state === "reached"} state={state} decorative />
              <span className="lg-step-name">{L.name}</span>
              {state === "reached" && <span className="lg-step-sub">{mine.tierLabel ? `Step ${mine.tierLabel}` : "You are here"}</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
