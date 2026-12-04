import "server-only";
import { buildWeeklyMessage, type WeeklySummary } from "@/lib/weekly-summary";
import { ownWebhook, postToSlack } from "@/lib/slack";
import { startOfDayIn, startOfWeekIn } from "@/lib/org-time";
import type { OrganizationRecord, Repositories } from "@/server/repositories";
import { isManager, type Ctx } from "./base";
import { CampaignService } from "./campaign.service";
import { SlackDeliveryService } from "./slack-delivery.service";

/**
 * The Monday summary for owners and admins: last week's activities, replies, meetings, deals won, goals and campaigns.
 * It goes to the organization's Slack channel and to each owner's and admin's own Slack link (when they have one).
 */
export class WeeklySummaryService {
  constructor(private readonly repos: Repositories) {}

  /** Last full week (Monday to Sunday) in the organization's time zone. */
  async build(org: OrganizationRecord, now: Date): Promise<WeeklySummary> {
    const thisMonday = startOfWeekIn(now.getTime(), org.timezone);
    const from = new Date(startOfWeekIn(thisMonday - 3_600_000, org.timezone));
    const to = new Date(thisMonday);
    const [per, replies, deals, team, orgGoal, goalPeople, campaigns] = await Promise.all([
      this.repos.reports.perPerson(org.id, from, to),
      this.repos.reports.replies(org.id, from, to),
      this.repos.reports.deals(org.id, from, to),
      this.repos.members.listActive(org.id),
      this.repos.goals.org(org.id),
      this.repos.goals.people(org.id),
      new CampaignService(this.repos).progress({ orgId: org.id }, now).catch(() => []),
    ]);
    const names = new Map(team.map((m) => [m.userId, m.name]));
    const mine = new Map(per.map((r) => [r.userId, r]));
    const targeted = goalPeople
      .map((p) => ({ a: p.activities ?? orgGoal.activities, m: p.meetings ?? orgGoal.meetings, row: mine.get(p.userId) }))
      .filter((p) => p.a !== null || p.m !== null);
    const met = targeted.filter((p) => (p.a === null || (p.row?.activities ?? 0) >= p.a) && (p.m === null || (p.row?.meetings ?? 0) >= p.m)).length;
    return {
      from, to, timeZone: org.timezone,
      activities: per.reduce((n, r) => n + r.activities, 0),
      replies,
      meetings: per.reduce((n, r) => n + r.meetings, 0),
      reachedMeeting: deals.reachedMeeting,
      won: { count: deals.won, value: deals.wonValue },
      people: per.filter((r) => names.has(r.userId)).map((r) => ({ name: names.get(r.userId)!, activities: r.activities, meetings: r.meetings })).sort((a, b) => b.activities - a.activities),
      goal: targeted.length > 0 ? { met, of: targeted.length } : null,
      campaigns: campaigns
        .filter((c) => c.state === "running")
        .map((c) => ({ name: c.campaign.name, line: c.targets.map((t) => `${t.label} ${t.done}/${t.target}`).join(", ") })),
    };
  }

  /** Posts last week's summary. Returns how many places it reached. */
  async post(org: OrganizationRecord, now: Date, orgUrl: string | null): Promise<{ sent: number; errors: string[] }> {
    const message = buildWeeklyMessage(await this.build(org, now));
    const urls = new Set<string>();
    if (orgUrl) urls.add(orgUrl);
    for (const m of (await this.repos.members.listActive(org.id)).filter((x) => x.role === "owner" || x.role === "admin")) {
      const own = ownWebhook(await this.repos.members.getSlackLink(org.id, m.userId));
      if (own) urls.add(own);
    }
    let sent = 0;
    const errors: string[] = [];
    for (const url of urls) {
      const r = await postToSlack(url, message.blocks, message.text);
      if (r.ok) sent++;
      else errors.push(r.error ?? "unknown");
    }
    return { sent, errors };
  }

  /** True on the organization's Monday. */
  static isMonday(org: Pick<OrganizationRecord, "timezone">, now: Date): boolean {
    return startOfDayIn(now.getTime(), org.timezone) === startOfWeekIn(now.getTime(), org.timezone);
  }

  /** Owner or admin: send last week's summary now. */
  async sendNow(ctx: Ctx, now: Date = new Date()): Promise<{ sent: number; error?: string }> {
    if (!isManager(ctx)) return { sent: 0, error: "Only an owner or admin can do this." };
    const org = await this.repos.organizations.findById(ctx.orgId);
    if (!org) return { sent: 0, error: "Organization not found." };
    const r = await this.post(org, now, await new SlackDeliveryService(this.repos).webhookFor(org.id));
    if (r.sent === 0) return { sent: 0, error: r.errors[0] ? "Slack didn't accept the message." : "No Slack link is set up yet (organization or your own)." };
    return { sent: r.sent };
  }
}
