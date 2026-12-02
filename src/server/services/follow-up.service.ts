import "server-only";
import type { Repositories } from "@/server/repositories";
import type { DueItem } from "@/lib/follow-up-time";
import { FOLLOW_THROUGH_DAYS, type FollowThrough } from "@/lib/home-trends";
import type { Ctx } from "./base";

/**
 * One person's follow-up reminders.
 * Nothing runs in the background for a page: whether a reminder is "due" is worked out when it loads.
 * Slack delivery is SlackDeliveryService; the daily run is DailyReminderJob.
 *
 * Reminders are always on the person's own emails (an admin can't change a teammate's reminder).
 */

export const DUE_LIST_LIMIT = 50;
const DAY = 86_400_000;

export const asDue = (r: { id: string; email: string; name: string | null; subject: string | null; dueAt: Date; step: number }): DueItem => ({
  ...r,
  dueAt: r.dueAt.toISOString(),
});

export class FollowUpService {
  constructor(private readonly repos: Repositories) {}

  /* ---------- One person's reminders ---------- */

  /**
   * Sets (or changes) the reminder on one of your own sent emails. `at` is the start of the chosen day
   * (worked out in the browser in the person's own time zone).
   */
  async set(ctx: Ctx, emailId: string, at: string): Promise<boolean> {
    const when = new Date(at);
    const now = Date.now();
    if (Number.isNaN(when.getTime())) return false;
    // A sensible window: from yesterday (a time zone's "today") to about two years ahead.
    if (when.getTime() < now - 2 * DAY || when.getTime() > now + 730 * DAY) return false;
    return this.repos.emails.setFollowUp(ctx.orgId, ctx.userId, emailId, "always", when);
  }

  /** Pushes a reminder back by 1 or 3 days from now. */
  async snooze(ctx: Ctx, emailId: string, days: number): Promise<boolean> {
    if (days !== 1 && days !== 3) return false;
    return this.repos.emails.snoozeFollowUp(ctx.orgId, ctx.userId, emailId, new Date(Date.now() + days * DAY));
  }

  /** "No follow-up needed": the reminder is finished. */
  async done(ctx: Ctx, emailId: string): Promise<boolean> {
    return this.repos.emails.doneFollowUp(ctx.orgId, ctx.userId, emailId);
  }

  /** Your own reminders that are due now, the longest overdue first. */
  async due(ctx: Pick<Ctx, "orgId" | "userId">, opts: { now?: Date; limit?: number } = {}): Promise<DueItem[]> {
    const rows = await this.repos.emails.listDue(ctx.orgId, ctx.userId, opts.now ?? new Date(), opts.limit ?? DUE_LIST_LIMIT);
    return rows.map(asDue);
  }

  /** When you wrote follow-ups (in the last 2 days) for a reminder that had already come due. For the "Follow up on time" goal. */
  async onTime(ctx: Pick<Ctx, "orgId" | "userId">, now: Date = new Date()): Promise<string[]> {
    const rows = await this.repos.emails.onTimeFollowUps(ctx.orgId, ctx.userId, new Date(now.getTime() - 2 * DAY));
    return rows.map((t) => t.toISOString());
  }

  /**
   * How far your own chains went (Home's "How far you follow up"): your first emails sent in the last
   * FOLLOW_THROUGH_DAYS days, how many got a 1st, 2nd and 3rd follow-up, and where the rest stand now.
   * Always your own emails in this organization. Read-only.
   */
  async followThrough(ctx: Pick<Ctx, "orgId" | "userId">, now: Date = new Date()): Promise<FollowThrough> {
    const r = await this.repos.stats.followThrough(ctx.orgId, ctx.userId, new Date(now.getTime() - FOLLOW_THROUGH_DAYS * DAY), now);
    const waiting = Math.max(0, r.started - r.followedUp1);
    // The buckets come from one query, so they add up; clamp anyway so a bad row can never show a negative.
    const closed = Math.max(0, waiting - r.drafted - r.due - r.upcoming);
    return {
      days: FOLLOW_THROUGH_DAYS,
      started: r.started,
      followedUp: [r.followedUp1, r.followedUp2, r.followedUp3],
      notYet: { drafted: r.drafted, due: r.due, upcoming: r.upcoming, closed },
    };
  }
}
