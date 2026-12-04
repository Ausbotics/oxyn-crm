import "server-only";
import { startOfCalendarDayIn } from "@/lib/org-time";
import { isChannel, MAX_INTERACTION_NOTE, type DueTouchpoint, type InteractionRecord } from "@/lib/interactions";
import type { Repositories } from "@/server/repositories";
import type { Ctx } from "./base";

/** Anyone in the organization can log a LinkedIn message, call, WhatsApp, meeting or informal chat on a lead, and read the history. */
export class InteractionService {
  constructor(private readonly repos: Repositories) {}

  /** `on` is a day (YYYY-MM-DD, not in the future); empty means now. */
  async log(ctx: Ctx, leadId: string, input: { channel: unknown; note: unknown; on?: unknown; remindOn?: unknown }, now: Date = new Date()): Promise<"saved" | "missing" | "bad_channel" | "empty" | "too_long" | "bad_date" | "bad_reminder"> {
    if (!isChannel(input.channel)) return "bad_channel";
    const note = typeof input.note === "string" ? input.note.replace(/\s+/g, " ").trim() : "";
    if (!note) return "empty";
    if (note.length > MAX_INTERACTION_NOTE) return "too_long";
    let at = now;
    if (typeof input.on === "string" && input.on.trim()) {
      const d = new Date(`${input.on.trim()}T12:00:00Z`);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.on.trim()) || Number.isNaN(d.getTime()) || d.getTime() > now.getTime() + 86_400_000) return "bad_date";
      at = d;
    }
    // "Remind me on": a day from today to about a year ahead.
    let remindAt: Date | null = null;
    if (typeof input.remindOn === "string" && input.remindOn.trim()) {
      const day = input.remindOn.trim();
      const org = await this.repos.organizations.findById(ctx.orgId);
      // The start of that day in the organization's own time zone, like every other follow-up day.
      const d = /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(`${day}T00:00:00Z`)) ? new Date(startOfCalendarDayIn(day, org?.timezone ?? "UTC")) : null;
      // From today (whose start is up to a day ago) to about a year ahead.
      if (!d || d.getTime() <= now.getTime() - 86_400_000 || d.getTime() >= now.getTime() + 366 * 86_400_000) return "bad_reminder";
      remindAt = d;
    }
    return (await this.repos.interactions.add(ctx.orgId, { leadId, userId: ctx.userId, channel: input.channel, note, happenedAt: at, remindAt })) ? "saved" : "missing";
  }

  async list(ctx: Ctx, leadId: string, limit = 20): Promise<InteractionRecord[]> {
    return this.repos.interactions.list(ctx.orgId, leadId, Math.min(50, Math.max(1, limit)));
  }

  /** Your touchpoint reminders that are due now. */
  dueReminders(ctx: Pick<Ctx, "orgId" | "userId">, now: Date = new Date()): Promise<DueTouchpoint[]> {
    return this.repos.interactions.dueReminders(ctx.orgId, ctx.userId, now, 50);
  }

  finishReminder(ctx: Ctx, id: string): Promise<boolean> {
    return this.repos.interactions.finishReminder(ctx.orgId, ctx.userId, id);
  }

  /** Pushes a reminder back by 1 or 3 days from now. */
  snoozeReminder(ctx: Ctx, id: string, days: number, now: Date = new Date()): Promise<boolean> {
    if (days !== 1 && days !== 3) return Promise.resolve(false);
    return this.repos.interactions.snoozeReminder(ctx.orgId, ctx.userId, id, new Date(now.getTime() + days * 86_400_000));
  }
}
