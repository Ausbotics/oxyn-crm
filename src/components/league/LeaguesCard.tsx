import { LEAGUES, leagueFor } from "@/lib/game";
import { LeagueBadge } from "./LeagueBadge";

export function LeaguesCard({ level }: { level: number }) {
  const mine = leagueFor(level);
  return (
    <section className="a-card a-card-pad lg-card" aria-labelledby="leagues-title" data-tour="lb-leagues">
      <h2 id="leagues-title" className="a-title a-title-md">
        Leagues
      </h2>
      <div className="lg-now">
        <LeagueBadge level={level} size={52} showTier state="reached" decorative />
        <div className="lg-now-text">
          <b>{mine.name}</b>
          <span>{mine.nextName ? (mine.nextIsNewLeague ? `Next: ${mine.nextName}, a new league` : `Next: ${mine.nextName}`) : "You've reached the top"}</span>
        </div>
      </div>
      <ol className="lg-path">
        {LEAGUES.map((L, i) => {
          const state = i < mine.leagueIndex ? "passed" : i === mine.leagueIndex ? "reached" : "later";
          const shown = state === "reached" ? level : L.firstLevel;
          const done = state === "passed" ? L.tiers : state === "reached" ? level - L.firstLevel : 0;
          return (
            <li key={L.id} className="lg-step" style={{ ["--i" as string]: i }} data-state={state} aria-current={state === "reached" ? "step" : undefined}>
              <LeagueBadge level={shown} size={30} showTier={false} state={state} decorative />
              <span className="lg-step-name">{L.name}</span>
              {L.tiers > 1 && (
                <span className="lg-pips" aria-label={`${Math.min(done + (state === "reached" ? 1 : 0), L.tiers)} of ${L.tiers} steps`}>
                  {Array.from({ length: L.tiers }, (_, k) => (
                    <i key={k} data-on={k < done || (state === "reached" && k === done) ? "" : undefined} />
                  ))}
                </span>
              )}
              {state === "reached" && <span className="lg-step-sub">You are here</span>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
