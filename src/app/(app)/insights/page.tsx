import { BusyTimes } from "@/components/insights/BusyTimes";
import { FollowThrough } from "@/components/insights/FollowThrough";
import { FollowThroughByPerson } from "@/components/insights/FollowThroughByPerson";
import { InsightsEmpty } from "@/components/insights/InsightsEmpty";
import { LeadPipeline } from "@/components/insights/LeadPipeline";
import { PeopleBreakdown, type PersonCounts } from "@/components/insights/PeopleBreakdown";
import { TeamLines } from "@/components/TeamLines";
import { Trend } from "@/components/Trend";
import { TimeZoneNote } from "@/components/When";
import { PageHead, PeoplePicker, Stat, Stats } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { InsightsGuide } from "@/components/tour/PageGuides";
import { seenGuide } from "@/lib/tours/seen";
import { ShareMenu } from "@/components/share/ShareMenu";
import { followThroughByPerson, leadPipeline, tallyFollowUps } from "@/lib/insights-analysis";
import { ctxOf, service } from "@/server/services/base";
import { EVERYONE, InsightsService } from "@/server/services/insights.service";

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function InsightsPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const sp = await searchParams;
  const asked = typeof sp.user === "string" ? sp.user : "";
  // Who may see whom is decided in the service: only owners and admins ever get a teammate's numbers.
  const view = await (await service(InsightsService)).view(ctxOf(me), asked);
  const { people, sent, viewing, person } = view;
  const everyone = viewing === EVERYONE;
  const guideSeen = await seenGuide(me.id, "insights");
  const firstName = person.name.split(" ")[0];
  // Whose emails these are, in words: "your", "Meera's" or "everyone's".
  const whose = everyone ? "everyone's" : viewing === me.id ? "your" : `${firstName}'s`;

  const total = sent.length;
  const leadEmails = sent.filter((e) => e.forLead).length;
  const followUps = sent.filter((e) => e.followUp).length;
  const sentTimes = sent.map((e) => e.sentAt.toISOString());
  const leadTimes = sent.filter((e) => e.forLead).map((e) => e.sentAt.toISOString());
  const sendsTitle = everyone ? "When the team sends" : viewing === me.id ? "When you send" : `When ${firstName} sends`;

  // Person by person (owners and admins looking at everyone): counts only.
  const byPerson: PersonCounts[] = everyone
    ? people.map((p) => {
        const mine = sent.filter((e) => e.ownerId === p.id);
        return {
          id: p.id,
          name: p.name,
          admin: p.role === "admin",
          sent: mine.length,
          leadEmails: mine.filter((e) => e.forLead).length,
          followUps: mine.filter((e) => e.followUp).length,
        };
      })
    : [];

  // Lead pipeline and follow-through: plain counts of what was done with leads and reminders (nobody's opens or replies are recorded).
  const now = view.asOf.getTime();
  const pipeline = leadPipeline(view.pipeline, now);
  const followTally = tallyFollowUps(view.followUpsDue, now);
  const followByPerson = everyone ? followThroughByPerson(people, view.followUpsDue, now) : [];
  const pipelineWho = everyone ? "the team" : viewing === me.id ? "you" : firstName;
  const waitingNote = view.openLeads ? ` ${view.openLeads} ${view.openLeads === 1 ? "lead is" : "leads are"} waiting in the list.` : "";
  const pipelineEmpty = everyone
    ? `Nobody took a lead from the list in the last 30 days.${waitingNote}`
    : viewing === me.id
      ? "You haven't taken a lead from the list in the last 30 days."
      : `${firstName} hasn't taken a lead from the list in the last 30 days.`;
  const followEmpty = everyone
    ? "No follow-up reminders came due for anyone in the last 30 days."
    : viewing === me.id
      ? "None of your follow-up reminders came due in the last 30 days."
      : `None of ${firstName}'s follow-up reminders came due in the last 30 days.`;

  return (
    <>
      <PageHead
        title={everyone ? "Everyone's insights" : viewing === me.id ? "Insights" : `${firstName}'s insights`}
        sub={everyone ? "The whole team added together, over the last 30 days." : `What ${whose === "your" ? "you" : firstName} did over the last 30 days.`}
      >
        <InsightsGuide seen={guideSeen} team={view.canSeeTeam && people.length > 1} everyone={everyone} empty={total === 0} share={view.canSeeTeam} />
        {view.canSeeTeam && (
          <span data-tour="insights-share">
            <ShareMenu kind="report" label="Share this report" />
          </span>
        )}
      </PageHead>

      {view.canSeeTeam && people.length > 1 && (
        <div data-tour="insights-people">
        <PeoplePicker
          people={people}
          meId={me.id}
          viewing={viewing}
          hrefFor={(id) => (id === me.id ? "/insights" : `/insights?user=${id}`)}
          everyone={{ href: `/insights?user=${EVERYONE}`, current: everyone }}
          label="Choose whose insights to see"
        />
        </div>
      )}

      {total === 0 ? (
        <div data-tour="insights-empty">
          <InsightsEmpty whose={whose} />
        </div>
      ) : (
        <>
        <Stats cols={3} label="The last 30 days in numbers" tour="insights-stats">
          <Stat label="Emails sent" value={total} sub="in the last 30 days" />
          <Stat label="To leads" value={leadEmails} sub={leadEmails === 1 ? "email to a lead from the list" : "emails to leads from the list"} />
          <Stat label="Follow-ups sent" value={followUps} sub={followUps === 1 ? "later email in a chain" : "later emails in a chain"} />
        </Stats>

        <div data-tour="insights-trend">
          <Trend
            title="Emails sent each day"
            note="How many emails were sent on each day, with the ones to leads in darker blue"
            sent={sentTimes}
            leads={leadTimes}
          />
        </div>

        <div data-tour="insights-busy">
          <BusyTimes sent={sentTimes} title={sendsTitle} />
        </div>

        <section className="ins-follow" aria-labelledby="ins-follow-title">
          <div className="ins-section-head">
            <h2 id="ins-follow-title" className="ins-section-title">From lead to follow-up</h2>
          </div>
          <div className="ins-grid">
            <LeadPipeline data={pipeline} who={pipelineWho} openLeads={view.openLeads} empty={pipelineEmpty} />
            <FollowThrough tally={followTally} whose={whose} empty={followEmpty} />
          </div>
        </section>

        {everyone && (
          <section className="ins-team" aria-labelledby="ins-team-title" data-tour="insights-team">
            <div className="ins-section-head">
              <h2 id="ins-team-title" className="ins-section-title">Person by person</h2>
            </div>
            <PeopleBreakdown people={byPerson} meId={me.id} />
            <FollowThroughByPerson rows={followByPerson} meId={me.id} />
            <TeamLines people={people.map((p) => ({ id: p.id, name: p.name }))} sent={sent.map((e) => ({ owner: e.ownerId, at: e.sentAt.toISOString() }))} />
          </section>
        )}
        </>
      )}

      <TimeZoneNote />
    </>
  );
}
