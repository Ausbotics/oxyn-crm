import Link from "next/link";
import { TrackButton } from "@/components/TrackEmail";
import { getGameState } from "@/components/game/state";
import { FollowThroughCard } from "@/components/home/FollowThroughCard";
import { Hero } from "@/components/home/Hero";
import { PaceCard } from "@/components/home/PaceCard";
import { WeeklyGoalCard } from "@/components/home/WeeklyGoalCard";
import { TouchpointReminders } from "@/components/home/TouchpointReminders";
import { PipelineCard } from "@/components/home/PipelineCard";
import { PointMark } from "@/components/home/PointMark";
import { Prizes } from "@/components/home/Prizes";
import { SideColumn } from "@/components/home/SideColumn";
import { StatTiles } from "@/components/home/StatTiles";
import { WeekChart } from "@/components/home/WeekChart";
import { loadHomeWeek } from "@/components/home/data";
import { ResultsEmpty } from "@/components/results/ResultsEmpty";
import { TimeZoneNote, When } from "@/components/When";
import { Notice, PeoplePicker } from "@/components/ui";
import { ChipTabs } from "@/components/touch/ChipTabs";
import { ordinal } from "@/lib/follow-up-time";
import { HomeGuide } from "@/components/tour/PageGuides";
import { requireUser } from "@/lib/auth";
import { seenGuide } from "@/lib/tours/seen";
import { STATUS_LABEL, iso } from "@/lib/format";
import { emailPointsNote, pointsForEmail } from "@/lib/game";
import { ctxOf, service } from "@/server/services/base";
import { EmailService, type ResultsFilter } from "@/server/services/email.service";
import { FollowUpService } from "@/server/services/follow-up.service";
import { GoalService } from "@/server/services/goal.service";
import { InteractionService } from "@/server/services/interaction.service";
import { LeadService } from "@/server/services/lead.service";

type SP = Promise<Record<string, string | string[] | undefined>>;

const FILTERS = [
  { key: "all", label: "All" },
  { key: "sent", label: "Sent" },
  { key: "draft", label: "Not sent yet" },
] as const satisfies readonly { key: ResultsFilter; label: string }[];
type FilterKey = (typeof FILTERS)[number]["key"];

/** The list shows at most this many emails, newest first. */
const LIMIT = 300;

export default async function ResultsPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");

  const isAdmin = me.role === "admin";
  const requested = isAdmin && str("user") !== me.id ? str("user") : "";
  const filter = (FILTERS.find((f) => f.key === str("show"))?.key ?? "all") as FilterKey;
  const search = str("q").slice(0, 100);

  // The list of people and the results load together. If an admin asks for someone who
  // isn't a member of this organization, fall back to their own results.
  // A person's own game (points, level) and the team's week load alongside, only on their own results.
  const ctx = ctxOf(me);
  const [emails, followUps] = await Promise.all([service(EmailService), service(FollowUpService)]);
  // The follow-through numbers are extra: if that read fails, Home still loads and just leaves the card out.
  const touchpoints = await (await service(InteractionService)).dueReminders(ctx).catch(() => []);
  const weeklyGoal = await (await service(GoalService)).progress(ctx).catch(() => null);
  // Extra too: Home still loads without the pipeline.
  const pipeline = await (await service(LeadService)).pipeline(ctx).catch(() => null);
  const loadOwn = () =>
    Promise.all([
      getGameState(me.id, me.orgId),
      loadHomeWeek(me),
      followUps.due(ctx),
      followUps.onTime(ctx),
      followUps.followThrough(ctx).catch((err) => {
        console.error("[home] could not load follow-through", err);
        return null;
      }),
    ]);
  const [people, first, ownData] = await Promise.all([
    emails.teammates(ctx),
    emails.results(ctx, requested || me.id, filter, search, LIMIT),
    requested ? Promise.resolve(null) : loadOwn(),
  ]);
  const known = Boolean(requested && first && people.some((p) => p.id === requested));
  const viewing = known ? requested : me.id;
  const { totals, rows, trend } = (known || !requested ? first : null) ?? (await emails.results(ctx, me.id, filter, search, LIMIT))!;
  const viewingPerson = viewing === me.id ? me : people.find((p) => p.id === viewing)!;

  const counts: Record<FilterKey, number> = {
    all: totals.total,
    sent: totals.sent,
    draft: totals.drafts,
  };

  const href = (patch: Record<string, string>) => {
    const p = new URLSearchParams();
    const merged = { user: viewing === me.id ? "" : viewing, show: filter === "all" ? "" : filter, q: search, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/?${s}` : "/";
  };

  const viewingSelf = viewing === me.id;
  const own = viewingSelf ? (ownData ?? (await loadOwn())) : null;
  const guideSeen = await seenGuide(me.id, "home");
  const firstName = viewingPerson.name.split(" ")[0];
  const narrowed = filter !== "all" || search !== "";
  const shown =
    rows.length >= LIMIT
      ? `Showing the latest ${LIMIT} emails`
      : narrowed
        ? `${rows.length} of ${totals.total} ${totals.total === 1 ? "email" : "emails"}`
        : `${rows.length} ${rows.length === 1 ? "email" : "emails"}`;

  return (
    <>
      {sp.welcome && <Notice kind="ok">You're all set. Your settings are saved, and you can change them anytime in Settings.</Notice>}
      {sp.deleted && <Notice kind="ok">The email was deleted.</Notice>}

      <div className="a-page h-home">
        <div className="a-col-main">
          <div className="guide-row">
            <HomeGuide seen={guideSeen} self={viewingSelf} admin={isAdmin} picker={isAdmin && people.length > 1} hasEmails={totals.total > 0} />
          </div>
          {isAdmin && people.length > 1 && (
            <div data-tour="home-people">
              <PeoplePicker
                people={people}
                meId={me.id}
                viewing={viewing}
                label="Choose whose results to see"
                hrefFor={(id) => href({ user: id === me.id ? "" : id, show: "", q: "" })}
              />
            </div>
          )}

          {own ? (
            <Hero total={own[0].total} level={own[0].level} meId={me.id} />
          ) : (
            <header className="h-other">
              <h1 className="a-title a-title-xl">{firstName}&apos;s results</h1>
              <p>You&apos;re viewing {viewingPerson.name}&apos;s emails. They only see their own.</p>
            </header>
          )}

          <section className="a-section" aria-labelledby="stats-title" data-tour="home-stats">
            <h2 id="stats-title" className="a-title a-title-lg">
              Statistics
            </h2>
            <StatTiles
              self={viewingSelf}
              facts={own?.[0].facts}
              times={own?.[0].times}
              sent={totals.sent}
              sentMonth={trend.sent.length}
              leadEmails={totals.leadEmails}
              drafts={totals.drafts}
            />
          </section>

          {own && (
            <section className="a-section" aria-labelledby="week-title" data-tour="home-week">
              <div className="a-section-head">
                <h2 id="week-title" className="a-title a-title-lg">
                  Points this week
                </h2>
                <Link href="/leaderboard" className="a-cap a-link">
                  Leaderboard
                </Link>
              </div>
              <WeekChart rows={own[1].rows} meId={me.id} />
            </section>
          )}

          {own && (
            <section className="a-section" aria-labelledby="progress-title" data-tour="home-progress">
              <h2 id="progress-title" className="a-title a-title-lg">
                Your progress
              </h2>
              <PaceCard times={own[0].times} olderSends={own[0].facts.sent > own[0].times.length} />
              {own[4] && <FollowThroughCard data={own[4]} />}
              {weeklyGoal && <WeeklyGoalCard data={weeklyGoal} />}
              {pipeline && <PipelineCard data={pipeline} />}
              <TouchpointReminders items={touchpoints} />
            </section>
          )}

          {own && <Prizes facts={own[0].facts} times={own[0].times} />}

          <section className="a-section" aria-label="Emails" data-tour="home-list">
            <div className="a-section-head">
              <h2 className="a-title a-title-lg">{viewingSelf ? "Your emails" : `${firstName}'s emails`}</h2>
            </div>
            <div className="h-toolbar" data-tour="home-filters">
              <ChipTabs
                className="h-tabs"
                label="Filter"
                current={filter}
                tabs={FILTERS.map((f) => ({ key: f.key, label: f.label, count: counts[f.key], href: href({ show: f.key === "all" ? "" : f.key }) }))}
              />
              <form className="a-search h-search" action="/" role="search">
                {viewing !== me.id && <input type="hidden" name="user" value={viewing} />}
                {filter !== "all" && <input type="hidden" name="show" value={filter} />}
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="6.5" />
                  <path d="M20 20l-4-4" />
                </svg>
                <input id="q" type="search" name="q" defaultValue={search} placeholder="Search people or subjects" aria-label="Search people or subjects" />
              </form>
            </div>

            {rows.length === 0 ? (
              <div className="a-card h-empty" data-tour="home-empty">
                {totals.total === 0 ? (
                  viewingSelf ? (
                    <ResultsEmpty title="No emails yet" action={<TrackButton className="a-btn">Log your first email</TrackButton>}>
                      Write your email in Gmail as usual, then note it down here. It takes about ten seconds, and you get points and a reminder to follow up.
                    </ResultsEmpty>
                  ) : (
                    <ResultsEmpty title="No emails yet">{viewingPerson.name} hasn&apos;t logged any emails yet.</ResultsEmpty>
                  )
                ) : (
                  <ResultsEmpty
                    title="Nothing matches"
                    action={
                      <Link href={href({ show: "", q: "" })} className="a-btn a-btn-ghost a-btn-sm">
                        Show all emails
                      </Link>
                    }
                  >
                    {search ? `No emails match \u201c${search}\u201d${filter !== "all" ? " with this filter" : ""}. Try other words or a different filter.` : "No emails with this status yet."}
                  </ResultsEmpty>
                )}
              </div>
            ) : (
              <div className="a-card h-mails">
                <ul className="a-list">
                  {rows.map((r) => (
                    <li key={r.id} className="h-mail-li" data-tour="home-row">
                      <Link href={`/emails/${r.id}`} className="a-row h-mail">
                        <span className="a-row-main">
                          <span className="a-row-title" title={r.recipientName || r.recipientEmail}>
                            {r.recipientName || r.recipientEmail}
                            {r.step > 1 && <span className="fu-step-pill" title={`Follow-up number ${r.step - 1}`}>{ordinal(r.step)}</span>}
                          </span>
                          <span className="a-row-sub" title={r.label || r.recipientEmail}>
                            {[r.recipientName ? r.recipientEmail : null, r.label].filter(Boolean).join(" · ") || "No subject"}
                          </span>
                        </span>
                        {r.forLead && <span className="h-lead" title="To a lead from the lead list">Lead</span>}
                        <span className={`h-status h-s-${r.status}`}>{STATUS_LABEL[r.status]}</span>
                        <span className="h-mail-when">
                          <When at={iso(r.sentAt)} />
                        </span>
                        <span className="h-mail-pts" title={emailPointsNote(r.status, r.forLead)}>
                          <PointMark points={pointsForEmail(r.status, r.forLead)} />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <div className="h-mails-foot">
                  <span>{shown}</span>
                  <TimeZoneNote className="h-zone" />
                </div>
              </div>
            )}
          </section>
        </div>

        {own && (
          <aside className="a-col-side" aria-label="Your game">
            <SideColumn
              meId={me.id}
              facts={own[0].facts}
              times={own[0].times}
              total={own[0].total}
              leadEmails={totals.leadEmails}
              rows={own[1].rows}
              leadTimes={own[1].leadTimes}
              followUps={own[2]}
              followUpTimes={own[3]}
            />
          </aside>
        )}
      </div>
    </>
  );
}
