import "server-only";
import { envWebhook, ownWebhook } from "@/lib/slack";
import type { Repositories } from "@/server/repositories";
import { NotificationService } from "./notification.service";
import { PersonalSlackService } from "./personal-slack.service";
import { SlackDeliveryService } from "./slack-delivery.service";
import { WeeklySummaryService } from "./weekly-summary.service";

export type DailyRunResult = {
  organizations: number;
  posted: number;
  people: number;
  items: number;
  notices: number;
  summaries: number;
  errors: { orgId: string; error: string }[];
};

/** The daily run (/api/cron/follow-ups): in-app notices for each person, then each organization's Slack digest. */
export class DailyReminderJob {
  private readonly slack: SlackDeliveryService;

  constructor(private readonly repos: Repositories) {
    this.slack = new SlackDeliveryService(repos);
  }


  /**
   * Every organization that isn't paused and has reminders due: its list goes to its own Slack channel (when it has one),
   * and each person gets one in-app notice about their own due reminders.
   */
  async runDaily(now: Date = new Date()): Promise<DailyRunResult> {
    const out: DailyRunResult = { organizations: 0, posted: 0, people: 0, items: 0, notices: 0, summaries: 0, errors: [] };
    const notices = new NotificationService(this.repos);
    const useEnv = await this.slack.envWebhookUsable();

    // Organizations where someone has a reminder due (for the in-app notices), and organizations with a Slack
    // channel (for the digest: leads gone quiet and yesterday's league are worth a post even with nothing due).
    // Paused ones are left out.
    const ids = new Set(await this.repos.emails.organizationsWithDue(now));
    for (const o of await this.repos.organizations.listWithSlack()) ids.add(o.id);
    for (const id of await this.repos.members.orgIdsWithSlackLinks()) ids.add(id);
    if (useEnv) for (const o of (await this.repos.organizations.listAll({ limit: 1, offset: 0 })).rows) ids.add(o.id);
    for (const orgId of ids) {
      const org = await this.repos.organizations.findById(orgId);
      if (!org || org.suspendedAt) continue;
      out.organizations++;
      try {
        const groups = await this.slack.dueByPerson(org.id, now);

        for (const g of groups) {
          const n = g.items.length;
          await notices.notify({
            orgId: org.id,
            userId: g.userId,
            kind: "follow_up",
            title: n === 1 ? "1 follow-up is due today" : `${n} follow-ups are due today`,
            body: g.items
              .slice(0, 3)
              .map((i) => i.name?.trim() || i.email)
              .join(", ")
              .slice(0, 300),
            href: n === 1 ? `/emails/${g.items[0].id}` : "/",
          });
          out.notices++;
        }

        // Each person's own Slack message (only for people who added their own link here).
        const personal = await new PersonalSlackService(this.repos).sendMorning(org.id, now);
        for (const error of personal.errors) out.errors.push({ orgId: org.id, error });

        const url = ownWebhook(org.slackWebhookUrl) ?? (useEnv ? envWebhook() : null);

        // Mondays: last week's summary for owners and admins (their channel and their own Slack links).
        if (WeeklySummaryService.isMonday(org, now)) {
          const w = await new WeeklySummaryService(this.repos).post(org, now, url);
          out.summaries += w.sent;
          for (const error of w.errors) out.errors.push({ orgId: org.id, error: `weekly summary: ${error}` });
        }
        if (!url) continue;
        const r = await this.slack.postMorningList(org, url, now, groups);
        if (r.posted) {
          out.posted++;
          out.people += r.people;
          out.items += r.items;
        } else if (r.error) out.errors.push({ orgId: org.id, error: r.error });
      } catch (err) {
        console.error("[openrate] follow-up job failed for an organization", err);
        out.errors.push({ orgId: org.id, error: "couldn't read its reminders" });
      }
    }
    return out;
  }
}
