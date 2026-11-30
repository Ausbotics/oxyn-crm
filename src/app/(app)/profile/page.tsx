import Link from "next/link";
import { GameData, StreakDays, StreakValue, YourStamps, type ServerFacts } from "@/components/game/GameData";
import { LevelBar } from "@/components/game/LevelBar";
import { LevelPrize, PRIZES, hueStyle, prizeFor } from "@/components/game/LevelPrize";
import { PrizeShelf } from "@/components/game/PrizeShelf";
import { Avatar, PageHead, Stat, Stats } from "@/components/ui";
import { ProfileGuide } from "@/components/tour/PageGuides";
import { requireUser } from "@/lib/auth";
import { seenGuide } from "@/lib/tours/seen";
import { LeagueBadge } from "@/components/league/LeagueBadge";
import { getGameState } from "@/components/game/state";
import { leagueFor } from "@/lib/game";

const fmt = (n: number) => n.toLocaleString("en-US");

/** Everything the viewer has won: their level and its prize, every level prize, and all the stamps. */
export default async function ProfilePage() {
  const me = await requireUser();
  // Your points in this organization: the same numbers the layout already read (shared through cache()).
  const game = await getGameState(me.id, me.orgId);
  const { total, level } = game;
  const guideSeen = await seenGuide(me.id, "profile");
  const t = game.facts;
  const prize = prizeFor(level.level);
  const league = leagueFor(level.level);
  const person = { id: me.id, name: me.name, admin: me.role === "admin" };
  const facts: Record<string, ServerFacts> = { [me.id]: game.facts };
  const times = { [me.id]: game.times };

  return (
    <GameData people={[person]} facts={facts} times={times} span={90}>
      <div className="game-page">
        <PageHead title="Your profile" sub={`Your level, the prizes you have won and every stamp you have collected in ${me.orgName}.`}>
          <ProfileGuide seen={guideSeen} />
          <Link href="/leaderboard" className="btn" data-tour="profile-board">
            See the leaderboard
          </Link>
        </PageHead>

        <section className="card pf-hero" aria-label="You" style={hueStyle(prize.hue)} data-tour="profile-hero">
          <div className="pf-who">
            <Avatar name={me.name} admin={person.admin} />
            <div className="pf-name">
              <h2>{me.name}</h2>
              <span>
                {me.orgRole === "owner" ? "Owner" : person.admin ? "Admin" : "Team member"} · {me.orgName}
              </span>
            </div>
          </div>
          <div className="pf-prize">
            <div className="pf-prize-text">
              <b>
                {league.name} · Level {level.level}
              </b>
              <span className="num">{fmt(total)} points all time</span>
              <LevelBar level={level} total={total} compact />
            </div>
            <LeagueBadge level={level.level} size={72} decorative />
          </div>
        </section>

        <Stats label="Your totals" tour="profile-totals">
          <Stat label="Points" value={fmt(total)} sub="All time" />
          <Stat label="Emails sent" value={fmt(t.sent)} sub={t.sent ? "All time" : "None yet"} />
          <Stat label="To leads" value={fmt(t.leadEmails)} sub={t.leadEmails ? "Emails to leads from the list, all time" : "None yet"} />
          <Stat label="Your streak" value={<StreakValue id={me.id} />} sub={<StreakDays id={me.id} />} />
        </Stats>

        <section className="card" aria-labelledby="prizes-title" data-tour="profile-prizes">
          <div className="card-head">
            <h2 id="prizes-title">Your prizes</h2>
            <span className="aside num">
              {Math.min(level.level, PRIZES.length)} of {PRIZES.length} won
            </span>
          </div>
          <div className="md-pad">
            <PrizeShelf level={level} />
          </div>
        </section>

        <div data-tour="profile-stamps">
          <YourStamps id={me.id} />
        </div>
      </div>
    </GameData>
  );
}
