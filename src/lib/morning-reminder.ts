import "server-only";
import { service } from "@/server/services/base";
import {
  DailyReminderJob,
  type DailyRunResult,
} from "@/server/services/daily-reminder.job";
import type { MorningResult } from "@/server/services/slack-delivery.service";

export type { DailyRunResult, MorningResult };

export async function sendMorningLists(
  now: Date = new Date(),
): Promise<DailyRunResult> {
  return (await service(DailyReminderJob)).runDaily(now);
}
