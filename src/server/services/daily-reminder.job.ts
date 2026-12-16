import "server-only";
import { weekKeyIn } from "@/lib/org-time";
import { envWebhook, ownWebhook, settleInPool } from "@/lib/slack";
import type { OrganizationRunState, Repositories } from "@/server/repositories";
import { NotificationService } from "./notification.service";
import { PersonalSlackService } from "./personal-slack.service";
import { SlackDeliveryService } from "./slack-delivery.service";
import { WeeklySummaryService } from "./weekly-summary.service";
import { PlanService } from "@/server/plans/plan.service";
import { logError } from "@/lib/log";

export type DailyRunResult = {
  organizations: number;
  posted: number;
  people: number;
  items: number;
  notices: number;
  personal: number;
  summaries: number;
  errors: { orgId: string; error: string }[];
};

export const MORNING_HOUR = 9;
const ORG_CONCURRENCY = 5;
const NOTICE_CONCURRENCY = 5;

function zoneOrUtc(timeZone: string): string {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return timeZone;
  } catch {
    return "UTC";
  }
}

export function localDayIn(now: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: zoneOrUtc(timeZone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function localHourIn(now: Date, timeZone: string): number {
  const h = new Intl.DateTimeFormat("en-US", {
    timeZone: zoneOrUtc(timeZone),
    hour: "numeric",
    hourCycle: "h23",
  })
    .formatToParts(now)
    .find((p) => p.type === "hour")?.value;
  return Number(h ?? 0) % 24;
}

export class DailyReminderJob {
  private readonly slack: SlackDeliveryService;

  constructor(private readonly repos: Repositories) {
    this.slack = new SlackDeliveryService(repos);
  }

  async runDaily(now: Date = new Date()): Promise<DailyRunResult> {
    const out: DailyRunResult = {
      organizations: 0,
      posted: 0,
      people: 0,
      items: 0,
      notices: 0,
      personal: 0,
      summaries: 0,
      errors: [],
    };
    const notices = new NotificationService(this.repos);
    const useEnv = await this.slack.envWebhookUsable();

    const ids = new Set(await this.repos.emails.organizationsWithDue(now));
    for (const o of await this.repos.organizations.listWithSlack())
      ids.add(o.id);
    for (const id of await this.repos.members.orgIdsWithSlackLinks())
      ids.add(id);
    if (useEnv)
      for (const o of (
        await this.repos.organizations.listAll({ limit: 1, offset: 0 })
      ).rows)
        ids.add(o.id);
    const orgs = (await this.repos.organizations.listByIds([...ids])).filter(
      (o) => !o.suspendedAt && localHourIn(now, o.timezone) >= MORNING_HOUR,
    );
    out.organizations = orgs.length;

    const results = await settleInPool(orgs, ORG_CONCURRENCY, (org) =>
      this.runOrg(org, now, useEnv, notices, out),
    );
    results.forEach((r, i) => {
      if (r.status === "fulfilled") return;
      logError("[oxyn] follow-up job failed for an organization", r.reason);
      out.errors.push({ orgId: orgs[i].id, error: "the run failed" });
    });
    return out;
  }

  private async runOrg(
    org: OrganizationRunState,
    now: Date,
    useEnv: boolean,
    notices: NotificationService,
    out: DailyRunResult,
  ): Promise<void> {
    const day = localDayIn(now, org.timezone);
    const url =
      ownWebhook(org.slackWebhookUrl) ?? (useEnv ? envWebhook() : null);
    const plan = await new PlanService(this.repos).of(org.id, now);

    if (
      plan.has("weeklySummary") &&
      WeeklySummaryService.isMonday(org, now) &&
      org.lastWeeklySummaryWeek !== weekKeyIn(now.getTime(), org.timezone)
    ) {
      try {
        const w = await new WeeklySummaryService(this.repos).post(
          org,
          now,
          url,
          { claim: true },
        );
        out.summaries += w.sent;
        for (const error of w.errors)
          out.errors.push({ orgId: org.id, error: `weekly summary: ${error}` });
      } catch (err) {
        logError("[oxyn] weekly summary failed for an organization", err);
        out.errors.push({
          orgId: org.id,
          error: "weekly summary: couldn't read last week",
        });
      }
    }

    if (plan.has("personalSlack")) {
      try {
        const personal = await new PersonalSlackService(this.repos).sendMorning(
          org,
          now,
          day,
        );
        out.personal += personal.sent;
        for (const error of personal.errors)
          out.errors.push({ orgId: org.id, error });
      } catch (err) {
        logError("[oxyn] personal Slack messages failed for an organization", err);
        out.errors.push({
          orgId: org.id,
          error: "couldn't send the personal messages",
        });
      }
    }

    if (org.lastMorningPostOn === day) return;
    try {
      const groups = await this.slack.dueByPerson(org.id, now);
      if (!(await this.repos.organizations.claimMorningPost(org.id, day)))
        return;

      await settleInPool(groups, NOTICE_CONCURRENCY, async (g) => {
        const n = g.items.length;
        await notices.notify({
          orgId: org.id,
          userId: g.userId,
          kind: "follow_up",
          title:
            n === 1
              ? "1 follow-up is due today"
              : `${n} follow-ups are due today`,
          body: g.items
            .slice(0, 3)
            .map((i) => i.name?.trim() || i.email)
            .join(", ")
            .slice(0, 300),
          href: n === 1 ? `/emails/${g.items[0].id}` : "/",
        });
      });
      out.notices += groups.length;

      // In-app follow-up notices above are on every plan; the Slack post needs slackMorning.
      if (!url || !plan.has("slackMorning")) return;
      const r = await this.slack.postMorningList(org, url, now, groups);
      if (r.posted) {
        out.posted++;
        out.people += r.people;
        out.items += r.items;
      } else if (r.error) out.errors.push({ orgId: org.id, error: r.error });
    } catch (err) {
      logError("[oxyn] follow-up job failed for an organization", err);
      out.errors.push({ orgId: org.id, error: "couldn't read its reminders" });
    }
  }
}
