/*
 * The Slack morning list (server only). Each organization's due follow-ups go to that organization's own
 * channel; the work is done by DailyReminderJob (src/server/services/daily-reminder.job.ts).
 */
import "server-only";
import { service } from "@/server/services/base";
import { DailyReminderJob, type DailyRunResult } from "@/server/services/daily-reminder.job";
import type { MorningResult } from "@/server/services/slack-delivery.service";

export type { DailyRunResult, MorningResult };

/** The daily job: every organization's list to its own channel, plus each person's in-app notice. */
export async function sendMorningLists(now: Date = new Date()): Promise<DailyRunResult> {
  return (await service(DailyReminderJob)).runDaily(now);
}
