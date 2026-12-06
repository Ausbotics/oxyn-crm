import Link from "next/link";
import { headers } from "next/headers";
import { sendSlackTest, sendSlackToday, sendWeeklySummary } from "@/app/slack-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { activityTone, describeActivity } from "@/components/team/activity";
import { DeleteOrg } from "@/components/team/DeleteOrg";
import { InviteForm } from "@/components/team/InviteForm";
import { InviteList, type PendingInvite } from "@/components/team/InviteList";
import { MemberRow } from "@/components/team/MemberRow";
import { GoalsForm } from "@/components/team/GoalsForm";
import { GoalService } from "@/server/services/goal.service";
import { OrgSettings } from "@/components/team/OrgSettings";
import { When } from "@/components/When";
import { Empty, Notice, PageHead, Stat, Stats, UpgradeNote } from "@/components/ui";
import { PlanService } from "@/server/plans/plan.service";
import { planNeeded } from "@/server/plans/plans";
import { TeamGuide } from "@/components/tour/PageGuides";
import { requireAdmin } from "@/lib/auth";
import { isSlackNotice } from "@/lib/slack";
import { seenGuide } from "@/lib/tours/seen";
import { baseUrl } from "@/lib/request";
import { ctxOf, service } from "@/server/services/base";
import { SlackDeliveryService } from "@/server/services/slack-delivery.service";
import { OrganizationService } from "@/server/services/organization.service";
import { TeamService } from "@/server/services/team.service";

export const metadata = { title: "Team · OxynCRM" };

type SP = Promise<Record<string, string | string[] | undefined>>;
type Tab = "members" | "invitations" | "organization" | "activity";
const TABS: { id: Tab; label: string }[] = [
  { id: "members", label: "People" },
  { id: "invitations", label: "Invites" },
  { id: "organization", label: "Organization" },
  { id: "activity", label: "Activity" },
];

function timeZones(): string[] {
  try {
    return (Intl as unknown as { supportedValuesOf(k: string): string[] }).supportedValuesOf("timeZone");
  } catch {
    return ["Asia/Kolkata", "UTC", "Europe/London", "America/New_York", "America/Los_Angeles", "Asia/Singapore", "Australia/Sydney"];
  }
}

function daysWord(ms: number): string {
  const days = Math.round(Math.abs(ms) / 86_400_000);
  if (days === 0) return ms >= 0 ? "expires today" : "expired today";
  const d = `${days} ${days === 1 ? "day" : "days"}`;
  return ms >= 0 ? `${d} left` : `expired ${d} ago`;
}

export default async function TeamPage({ searchParams }: { searchParams: SP }) {
  const me = await requireAdmin();
  const sp = await searchParams;
  const v = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const tab: Tab = (TABS.find((t) => t.id === v("tab"))?.id ?? (v("slack") ? "organization" : "members")) as Tab;
  const ctx = ctxOf(me);
  const team = await service(TeamService);

  const [overview, invites] = await Promise.all([team.overview(ctx), team.listInvitations(ctx)]);
  const members = overview.members;
  const owners = members.filter((m) => m.role === "owner").length;
  const counts: Partial<Record<Tab, number>> = { members: members.length, invitations: invites.length };

  const guideSeen = await seenGuide(me.id, "team");
  const slackNotice = v("slack") && isSlackNotice(v("msg")) ? <Notice kind={v("slack") === "ok" ? "ok" : "error"}>{v("msg")}</Notice> : null;

  return (
    <>
      <PageHead title="Team" sub={`Everyone in ${me.orgName}. People see only their own emails, plus the team leaderboard.`}>
        <TeamGuide seen={guideSeen} owner={me.orgRole === "owner"} />
      </PageHead>

      <nav className="segmented team-tabs" aria-label="Team sections" data-tour="team-tabs">
        {TABS.map((t) => (
          <Link key={t.id} data-tour={`team-tab-${t.id}`} href={t.id === "members" ? "/team" : `/team?tab=${t.id}`} aria-current={tab === t.id ? "true" : undefined} scroll={false}>
            {t.label}
            {counts[t.id] !== undefined && <span className="count num">{counts[t.id]}</span>}
          </Link>
        ))}
      </nav>

      {slackNotice}

      {tab === "members" && <MembersTab members={members} me={me} owners={owners} month={overview.month} invites={invites.length} />}

      {tab === "invitations" && (
        <div className="team-invites" data-tour="team-invites">
          <InviteForm canInviteOwner={me.orgRole === "owner"} />
          <InviteList invites={await pendingFor(invites)} />
        </div>
      )}

      {tab === "organization" && <OrganizationTab me={me} />}

      {tab === "activity" && <ActivityTab entries={await team.activity(ctx, { limit: 80 })} />}
    </>
  );
}

async function pendingFor(invites: Awaited<ReturnType<TeamService["listInvitations"]>>): Promise<PendingInvite[]> {
  const base = baseUrl(await headers());
  const now = Date.now();
  return invites.map((i) => ({
    id: i.id,
    email: i.email,
    role: i.role,
    inviterName: i.inviterName,
    link: `${base}/invite/${i.id}`,
    expiresAt: i.expiresAt.toISOString(),
    expired: i.expiresAt.getTime() < now,
    when: daysWord(i.expiresAt.getTime() - now),
  }));
}

function MembersTab({
  members,
  me,
  owners,
  month,
  invites,
}: {
  members: Awaited<ReturnType<TeamService["overview"]>>["members"];
  me: Awaited<ReturnType<typeof requireAdmin>>;
  owners: number;
  month: Awaited<ReturnType<TeamService["overview"]>>["month"];
  invites: number;
}) {
  const paused = members.filter((m) => m.paused).length;
  const peopleSub =
    members.length === 1
      ? "Just you so far"
      : [paused > 0 && `${paused} paused`, invites > 0 && `${invites} invited`].filter(Boolean).join(" · ") || "Everyone is active";
  return (
    <>
      <div className="team-stats" data-tour="team-stats">
        <Stats cols={4} label="The team in numbers">
          <Stat label="People" value={members.length} sub={peopleSub} />
          <Stat label="Emails sent" value={month.sent} sub={month.sent ? "in the last 30 days" : "nothing sent in the last 30 days"} />
          <Stat label="To leads" value={month.leadEmails} sub={month.sent ? "emails to leads from the list, last 30 days" : undefined} />
          <Stat label="Follow-ups" value={month.followUps} sub={month.sent ? "follow-ups sent, last 30 days" : undefined} />
        </Stats>
      </div>
      <section className="card members" aria-label="People in the organization" data-tour="team-members">
        <div className="card-head">
          <h2>People</h2>
          <div className="members-head-right">
            <Link href="/team?tab=invitations" className="btn btn-sm btn-primary" data-tour="team-invite-btn">
              Invite someone
            </Link>
          </div>
        </div>
        <ul className="member-list">
          {members.map((m) => (
            <MemberRow
              key={m.userId}
              m={{ id: m.userId, name: m.name, email: m.email, role: m.role, active: m.active, paused: m.paused, sent: m.sent, leadEmails: m.leadEmails, followUps: m.followUps }}
              isMe={m.userId === me.id}
              myRole={me.orgRole}
              owners={owners}
            />
          ))}
        </ul>
        <p className="quiet-note">
          {members.length === 1 ? "It's just you so far. Invite someone and they'll get their own results. " : ""}
          Owners can do everything. Admins manage the team too. Members see their own emails and the leaderboard. Pausing someone stops them using this
          organization until you turn them back on. Their other organizations keep working.
        </p>
      </section>
    </>
  );
}

async function OrganizationTab({ me }: { me: Awaited<ReturnType<typeof requireAdmin>> }) {
  const [org, webhook] = await Promise.all([
    (await service(OrganizationService)).get(ctxOf(me)),
    (await service(SlackDeliveryService)).webhookFor(me.orgId),
  ]);
  const slackOn = Boolean(webhook);
  const [goals, plan] = await Promise.all([(await service(GoalService)).settings(ctxOf(me)), (await service(PlanService)).of(me.orgId)]);
  return (
    <div className="org-area">
      <OrgSettings org={org} timeZones={timeZones()} />
      {goals && (
        <section className="card" aria-label="Weekly goals">
          <div className="card-head">
            <h2>Weekly goals</h2>
          </div>
          <div className="card-pad">
            {plan.has("goals") ? (
              <GoalsForm org={goals.org} people={goals.people} />
            ) : (
              <UpgradeNote manager>{planNeeded("goals")} Set a weekly target for emails, calls and meetings, for everyone or per person.</UpgradeNote>
            )}
          </div>
        </section>
      )}
      <section className="card" aria-label="Downloads">
        <div className="card-head">
          <h2>Download your data</h2>
        </div>
        <div className="card-pad stack-sm">
          <p className="small muted">Spreadsheet files (CSV) for backups, or before someone leaves. Each download is logged.</p>
          {!plan.has("leadCsv") && <UpgradeNote manager>{planNeeded("leadCsv")} Activities and payments can be downloaded on any plan.</UpgradeNote>}
          <div className="slack-actions">
            {plan.has("leadCsv") && (
              <a className="a-btn a-btn-ghost a-btn-sm" href="/api/export/leads" download>
                Leads
              </a>
            )}
            <a className="a-btn a-btn-ghost a-btn-sm" href="/api/export/activities" download>
              Activities
            </a>
            <a className="a-btn a-btn-ghost a-btn-sm" href="/api/export/payments" download>
              Payments
            </a>
          </div>
        </div>
      </section>
      <section className="card org-slack" aria-label="Slack reminders" data-tour="org-slack-card">
        <div className="card-head">
          <h2>Slack reminders</h2>
          <span className={`slack-status${slackOn ? " is-on" : ""}`}>{slackOn ? "Connected" : "Not set up yet"}</span>
        </div>
        <div className="card-pad stack-sm">
          {plan.has("slackMorning") ? (
          <p className="small muted">
            {slackOn
              ? "Every morning, one message in your team channel lists the follow-ups that are due, and on Mondays owners and admins get last week's summary. Send a test to check it reaches the right channel."
              : "Paste your Slack link in the form above and save. Then send a test message to check it reaches your channel."}
          </p>
          ) : (
            <UpgradeNote manager>{planNeeded("slackMorning")} In-app reminders keep working on every plan.</UpgradeNote>
          )}
          {slackOn && plan.has("slackMorning") && (
            <div className="slack-actions" data-tour="org-slack-test">
              <form action={sendSlackTest}>
                <SubmitButton className="a-btn a-btn-ghost a-btn-sm" pendingText="Sending…">
                  Send a test message
                </SubmitButton>
              </form>
              <form action={sendSlackToday}>
                <SubmitButton className="a-btn a-btn-sm" pendingText="Sending…">
                  Send today&apos;s list now
                </SubmitButton>
              </form>
              <form action={sendWeeklySummary}>
                <SubmitButton className="a-btn a-btn-ghost a-btn-sm" pendingText="Sending…">
                  Send last week&apos;s summary
                </SubmitButton>
              </form>
            </div>
          )}
        </div>
      </section>
      {me.orgRole === "owner" ? (
        <div data-tour="org-delete">
          <DeleteOrg name={org.name} />
        </div>
      ) : (
        <p className="quiet-note org-owner-note">Only an owner can delete the organization.</p>
      )}
    </div>
  );
}

function ActivityTab({ entries }: { entries: Awaited<ReturnType<TeamService["activity"]>> }) {
  return (
    <section className="card" aria-labelledby="activity-title" data-tour="team-activity">
      <div className="card-head">
        <h2 id="activity-title">Activity</h2>
        <span className="aside">Team changes, invites and settings, newest first</span>
      </div>
      {entries.length === 0 ? (
        <Empty small title="Nothing yet">Changes to the team and settings will show up here.</Empty>
      ) : (
        <ul className="timeline activity-list">
          {entries.map((e) => (
            <li key={e.id} className="tl-item">
              <span className={`tl-dot act-${activityTone(e.action)}`} aria-hidden="true" />
              <div className="tl-main">
                <b>{describeActivity(e)}</b>
              </div>
              <span className="activity-when">
                <When at={e.createdAt.toISOString()} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
