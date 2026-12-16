import "server-only";
import type { Repositories } from "@/server/repositories";
import type { DueItem } from "@/lib/follow-up-time";
import { FOLLOW_THROUGH_DAYS, type FollowThrough } from "@/lib/home-trends";
import type { Ctx } from "./base";

export const DUE_LIST_LIMIT = 50;
const DAY = 86_400_000;

export const asDue = (r: {
  id: string;
  email: string;
  name: string | null;
  subject: string | null;
  dueAt: Date;
  parentId: string;
  step: number;
  draftId: string | null;
}): DueItem => ({
  ...r,
  dueAt: r.dueAt.toISOString(),
});

export class FollowUpService {
  constructor(private readonly repos: Repositories) {}

  async set(ctx: Ctx, emailId: string, at: string): Promise<boolean> {
    const when = new Date(at);
    const now = Date.now();
    if (Number.isNaN(when.getTime())) return false;
    if (when.getTime() < now - 2 * DAY || when.getTime() > now + 730 * DAY)
      return false;
    return this.repos.emails.setFollowUp(
      ctx.orgId,
      ctx.userId,
      emailId,
      "always",
      when,
    );
  }

  async snooze(ctx: Ctx, emailId: string, days: number): Promise<boolean> {
    if (days !== 1 && days !== 3) return false;
    return this.repos.emails.snoozeFollowUp(
      ctx.orgId,
      ctx.userId,
      emailId,
      new Date(Date.now() + days * DAY),
    );
  }

  async done(ctx: Ctx, emailId: string): Promise<boolean> {
    return this.repos.emails.doneFollowUp(ctx.orgId, ctx.userId, emailId);
  }

  async due(
    ctx: Pick<Ctx, "orgId" | "userId">,
    opts: { now?: Date; limit?: number } = {},
  ): Promise<DueItem[]> {
    const rows = await this.repos.emails.listDue(
      ctx.orgId,
      ctx.userId,
      opts.now ?? new Date(),
      opts.limit ?? DUE_LIST_LIMIT,
    );
    return rows.map(asDue);
  }

  async onTime(
    ctx: Pick<Ctx, "orgId" | "userId">,
    now: Date = new Date(),
  ): Promise<string[]> {
    const rows = await this.repos.emails.onTimeFollowUps(
      ctx.orgId,
      ctx.userId,
      new Date(now.getTime() - 2 * DAY),
    );
    return rows.map((t) => t.toISOString());
  }

  async followThrough(
    ctx: Pick<Ctx, "orgId" | "userId">,
    now: Date = new Date(),
  ): Promise<FollowThrough> {
    const r = await this.repos.stats.followThrough(
      ctx.orgId,
      ctx.userId,
      new Date(now.getTime() - FOLLOW_THROUGH_DAYS * DAY),
      now,
    );
    const waiting = Math.max(0, r.started - r.followedUp1);
    const closed = Math.max(0, waiting - r.drafted - r.due - r.upcoming);
    return {
      days: FOLLOW_THROUGH_DAYS,
      started: r.started,
      followedUp: [r.followedUp1, r.followedUp2, r.followedUp3],
      notYet: { drafted: r.drafted, due: r.due, upcoming: r.upcoming, closed },
    };
  }
}
