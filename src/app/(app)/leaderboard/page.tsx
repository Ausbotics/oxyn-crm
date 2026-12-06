import Link from "next/link";
import { Shields } from "@/components/board/Shields";
import { GameData, LeaderBody, StreakLeader } from "@/components/game/GameData";
import { LeaguesCard } from "@/components/league/LeaguesCard";
import { HowPoints } from "@/components/game/HowPoints";
import { RaceChart } from "@/components/game/RaceChart";
import { Ranking } from "@/components/game/Ranking";
import { FirstRace } from "@/components/game/FirstRace";
import { LeaderboardGuide } from "@/components/tour/PageGuides";
import { requireUser } from "@/lib/auth";
import { seenGuide } from "@/lib/tours/seen";
import { ShareMenu } from "@/components/share/ShareMenu";
import { service } from "@/server/services/base";
import { GameService } from "@/server/services/game.service";

type SP = Promise<Record<string, string | string[] | undefined>>;

const PERIODS = [
  { key: "7", days: 7, label: "Last 7 days", race: "This week's race", short: "Week" },
  { key: "30", days: 30, label: "Last 30 days", race: "This month's race", short: "Month" },
  { key: "all", days: null, label: "All time", race: "The all-time race", short: "All time" },
] as const;
export default async function LeaderboardPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const sp = await searchParams;
  const period = PERIODS.find((p) => p.key === sp.period) ?? PERIODS[1];
  const v = await (await service(GameService)).leaderboardView({ userId: me.id, orgId: me.orgId }, { days: period.days });
  const { people, rows, leaders, pass } = v;
  const span = period.days ?? 90;
  const guideSeen = await seenGuide(me.id, "leaderboard");

  return (
    <GameData people={people} facts={v.facts} times={v.times} span={span}>
      <div className="a-page lb-page">
        <div className="a-col-main">
          <div className="guide-row">
            <LeaderboardGuide seen={guideSeen} fresh={v.fresh} alone={people.length <= 1} />
          </div>
          <header className="lb-head">
            <div className="lb-share" data-tour="lb-share">
              <ShareMenu kind="leaderboard" label="Share the leaderboard" />
            </div>
            <Shields tour="lb-periods" periods={PERIODS.map((p) => ({ key: p.key, label: p.short, href: p.key === "30" ? "/leaderboard" : `/leaderboard?period=${p.key}` }))} current={period.key} />
            <h1 className="a-title a-title-xl">{period.race}</h1>
            <p className="lb-line">Top 3 get a medal</p>
            <span className="a-cap lb-days">{period.days ? `Counting the last ${period.days} days` : "Counting everything so far"}</span>
          </header>
          <div className="lb-rule" aria-hidden="true" />
          {v.fresh ? (
            <FirstRace alone={people.length <= 1} canInvite={me.role === "admin"} />
          ) : (
            <>
              <div data-tour="lb-ranking">
                <Ranking rows={rows} meId={me.id} showMoves={period.days !== null} anyPoints={v.anyPoints} periodLabel={period.label} raceLabel={period.race} alone={people.length <= 1} />
              </div>

              <section className="a-card lb-leaders-card" aria-labelledby="leaders-title" data-tour="lb-leaders">
                <div className="a-card-head lb-card-head">
                  <h2 id="leaders-title" className="a-title a-title-md">Leaders</h2>
                  <span className="a-cap a-muted-text">{period.label}</span>
                </div>
                <div className="game-leaders lb-leaders">
                  <LeaderBody
                    title="Most emails sent"
                    rule="Emails marked sent"
                    who={leaders.sent?.who ?? []}
                    meId={me.id}
                    value={leaders.sent ? `${leaders.sent.sent} ${leaders.sent.sent === 1 ? "email" : "emails"}` : undefined}
                    none="No emails sent yet."
                  />
                  <LeaderBody
                    title="Most leads contacted"
                    rule="Emails sent to leads from the lead list"
                    who={leaders.leads?.who ?? []}
                    meId={me.id}
                    value={leaders.leads ? `${leaders.leads.leadEmails} ${leaders.leads.leadEmails === 1 ? "lead" : "leads"}` : undefined}
                    none="No leads contacted yet."
                  />
                  <StreakLeader people={people} meId={me.id} spanLabel={period.days ? `last ${period.days} days` : "last 90 days"} />
                </div>
              </section>

              <div data-tour="lb-race">
                <RaceChart people={v.racePeople} items={v.race} meId={me.id} />
              </div>
            </>
          )}
        </div>

        <aside className="a-col-side">
          <HowPoints level={v.myLevel} />
          <LeaguesCard level={v.myLevel} />
          <section className="a-card a-card-pad lb-pass" data-tour="lb-pass">
            <h2 className="a-title a-title-md">{pass.title}</h2>
            <p className="lb-pass-text">{pass.text}</p>
            <Link href="/leads" className="a-btn a-btn-block">
              Take a lead quest
            </Link>
          </section>
        </aside>
      </div>
    </GameData>
  );
}
