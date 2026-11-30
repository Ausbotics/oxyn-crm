import { TrackButton } from "@/components/TrackEmail";
import { LeagueBadge } from "@/components/league/LeagueBadge";
import { POINTS_RULE, leagueFor, type Level } from "@/lib/game";
import { HeroBar } from "@/components/touch/HeroBar";
import { TreasureChest } from "./icons";

/** The blue block at the top of Home: your level, how far to the next one, and the Log an email button. */
export function Hero({ total, level, meId }: { total: number; level: Level; meId: string }) {
  const league = leagueFor(level.level);
  const goal = league.nextName ?? "the next milestone";
  const pct = Math.max(0, Math.min(100, Math.round(level.progress * 100)));
  return (
    <section className="a-block h-hero" aria-labelledby="hero-title" data-tour="home-hero">
      <div className="h-hero-top">
        <div className="h-hero-text">
          <span className="h-league">
            <LeagueBadge level={level.level} size={34} decorative />
            <span className="h-league-name">{league.name}</span>
          </span>
          <h1 id="hero-title" className="a-title a-title-xl">
            {level.toGo} {level.toGo === 1 ? "point" : "points"} to {goal}
          </h1>
          <p>
            {POINTS_RULE}
          </p>
        </div>
        <TreasureChest />
      </div>
      <HeroBar meId={meId} total={total} from={level.from} to={level.to} pct={pct} goal={goal} />
      <TrackButton className="a-btn a-btn-lg a-on-block h-hero-btn" tour="home-track">Log an email</TrackButton>
    </section>
  );
}
