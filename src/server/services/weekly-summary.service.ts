import "server-only";
import { buildWeeklyMessage, type WeeklySummary } from "@/lib/weekly-summary";
import {
  ownWebhook,
  postToSlack,
  settleInPool,
  WEEKLY_TOO_SOON,
} from "@/lib/slack";
import { startOfDayIn, startOfWeekIn, weekKeyIn } from "@/lib/org-time";
import type { OrganizationRecord, Repositories } from "@/server/repositories";
import { isManager, type Ctx } from "./base";
import { CampaignService } from "./campaign.service";
import { SlackDeliveryService } from "./slack-delivery.service";
import { PlanService } from "@/server/plans/plan.service";
import { upgradeMessage } from "@/server/plans/plans";

const AUDIT_ACTION = "slack.weekly_summary";
const RESEND_GAP_MS = 10 * 60_000;
const POST_CONCURRENCY = 5;

export class WeeklySummaryService {
  constructor(private readonly repos: Repositories) {}

  async build(org: OrganizationRecord, now: Date): Promise<WeeklySummary> {
    const thisMonday = startOfWeekIn(now.getTime(), org.timezone);
    const from = new Date(startOfWeekIn(thisMonday - 3_600_000, org.timezone));
    const to = new Date(thisMonday);
    const [per, replies, deals, team, orgGoal, goalPeople, campaigns] =
      await Promise.all([
        this.repos.reports.perPerson(org.id, from, to),
        this.repos.reports.replies(org.id, from, to),
        this.repos.reports.deals(org.id, from, to),
        this.repos.members.listActive(org.id),
        this.repos.goals.org(org.id),
        this.repos.goals.people(org.id),
        new CampaignService(this.repos)
          .progress({ orgId: org.id }, now)
          .catch(() => []),
      ]);
    const names = new Map(team.map((m) => [m.userId, m.name]));
    const mine = new Map(per.map((r) => [r.userId, r]));
    const targeted = goalPeople
      .map((p) => ({
        a: p.activities ?? orgGoal.activities,
        m: p.meetings ?? orgGoal.meetings,
        row: mine.get(p.userId),
      }))
      .filter((p) => p.a !== null || p.m !== null);
    const met = targeted.filter(
      (p) =>
        (p.a === null || (p.row?.activities ?? 0) >= p.a) &&
        (p.m === null || (p.row?.meetings ?? 0) >= p.m),
    ).length;
    return {
      from,
      to,
      timeZone: org.timezone,
      activities: per.reduce((n, r) => n + r.activities, 0),
      replies,
      meetings: per.reduce((n, r) => n + r.meetings, 0),
      reachedMeeting: deals.reachedMeeting,
      won: { count: deals.won, value: deals.wonValue },
      people: per
        .filter((r) => names.has(r.userId))
        .map((r) => ({
          name: names.get(r.userId)!,
          activities: r.activities,
          meetings: r.meetings,
        }))
        .sort((a, b) => b.activities - a.activities),
      goal: targeted.length > 0 ? { met, of: targeted.length } : null,
      campaigns: campaigns
        .filter((c) => c.state === "running")
        .map((c) => ({
          name: c.campaign.name,
          line: c.targets
            .map((t) => `${t.label} ${t.done}/${t.target}`)
            .join(", "),
        })),
    };
  }

  private async destinations(
    org: OrganizationRecord,
    orgUrl: string | null,
  ): Promise<string[]> {
    const urls = new Set<string>();
    if (orgUrl) urls.add(orgUrl);
    for (const m of await this.repos.members.listSlackLinks(org.id)) {
      if (m.role !== "owner" && m.role !== "admin") continue;
      const own = ownWebhook(m.url);
      if (own) urls.add(own);
    }
    return [...urls];
  }

  async post(
    org: OrganizationRecord,
    now: Date,
    orgUrl: string | null,
    opts: { claim?: boolean } = {},
  ): Promise<{ sent: number; errors: string[]; skipped?: boolean }> {
    const urls = await this.destinations(org, orgUrl);
    if (urls.length === 0) return { sent: 0, errors: [] };
    const summary = await this.build(org, now);
    if (
      opts.claim &&
      !(await this.repos.organizations.claimWeeklySummary(
        org.id,
        weekKeyIn(now.getTime(), org.timezone),
      ))
    )
      return { sent: 0, errors: [], skipped: true };
    const message = buildWeeklyMessage(summary);
    const results = await settleInPool(urls, POST_CONCURRENCY, (url) =>
      postToSlack(url, message.blocks, message.text),
    );
    let sent = 0;
    const errors: string[] = [];
    for (const r of results) {
      if (r.status === "fulfilled" && r.value.ok) sent++;
      else
        errors.push(
          r.status === "fulfilled" ? (r.value.error ?? "unknown") : "unknown",
        );
    }
    return { sent, errors };
  }

  static isMonday(
    org: Pick<OrganizationRecord, "timezone">,
    now: Date,
  ): boolean {
    return (
      startOfDayIn(now.getTime(), org.timezone) ===
      startOfWeekIn(now.getTime(), org.timezone)
    );
  }

  async sendNow(
    ctx: Ctx,
    now: Date = new Date(),
  ): Promise<{ sent: number; error?: string }> {
    if (!isManager(ctx))
      return { sent: 0, error: "Only an owner or admin can do this." };
    if (!(await new PlanService(this.repos).has(ctx.orgId, "weeklySummary")))
      return { sent: 0, error: upgradeMessage("weeklySummary") };
    const org = await this.repos.organizations.findById(ctx.orgId);
    if (!org) return { sent: 0, error: "Organization not found." };
    const recent = await this.repos.audit
      .list(ctx.orgId, { limit: 50 })
      .catch(() => []);
    if (
      recent.some(
        (e) =>
          e.action === AUDIT_ACTION &&
          now.getTime() - e.createdAt.getTime() < RESEND_GAP_MS,
      )
    )
      return { sent: 0, error: WEEKLY_TOO_SOON };
    const r = await this.post(
      org,
      now,
      await new SlackDeliveryService(this.repos).webhookFor(org.id),
    );
    if (r.sent === 0)
      return {
        sent: 0,
        error: r.errors[0]
          ? "Slack didn't accept the message."
          : "No Slack link is set up yet (organization or your own).",
      };
    const week = weekKeyIn(now.getTime(), org.timezone);
    await this.repos.organizations
      .claimWeeklySummary(org.id, week)
      .catch(() => false);
    await this.repos.audit
      .record({
        orgId: ctx.orgId,
        actorId: ctx.userId,
        action: AUDIT_ACTION,
        targetType: "organization",
        targetId: ctx.orgId,
        meta: { sent: r.sent, failed: r.errors.length, week },
      })
      .catch(() => undefined);
    return { sent: r.sent };
  }
}
