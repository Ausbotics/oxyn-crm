import "server-only";
import { startOfCalendarDayIn, startOfDayIn } from "@/lib/org-time";
import { isChannel, MAX_INTERACTION_NOTE, type DueTouchpoint, type InteractionRecord } from "@/lib/interactions";
import type { Repositories } from "@/server/repositories";
import type { Ctx } from "./base";

const isDay = (s: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s;

const cleanNote = (s: string): string =>
  s
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

export class InteractionService {
  constructor(private readonly repos: Repositories) {}

  async log(ctx: Ctx, leadId: string, input: { channel: unknown; note: unknown; on?: unknown; remindOn?: unknown; requestId?: unknown }, now: Date = new Date()): Promise<"saved" | "missing" | "bad_channel" | "empty" | "too_long" | "bad_date" | "bad_reminder"> {
    if (!isChannel(input.channel)) return "bad_channel";
    const note = typeof input.note === "string" ? cleanNote(input.note) : "";
    if (!note) return "empty";
    if (note.length > MAX_INTERACTION_NOTE) return "too_long";
    const on = typeof input.on === "string" ? input.on.trim() : "";
    const remindOn = typeof input.remindOn === "string" ? input.remindOn.trim() : "";
    const zone = on || remindOn ? ((await this.repos.organizations.findById(ctx.orgId))?.timezone ?? "UTC") : "UTC";
    const today = startOfDayIn(now.getTime(), zone);
    let at = now;
    if (on) {
      if (!isDay(on)) return "bad_date";
      const start = startOfCalendarDayIn(on, zone);
      if (start > today) return "bad_date";
      if (start < today) at = new Date(Math.min(start + 12 * 3_600_000, now.getTime()));
    }
    if (at.getTime() > now.getTime()) return "bad_date";
    let remindAt: Date | null = null;
    if (remindOn) {
      if (!isDay(remindOn)) return "bad_reminder";
      const start = startOfCalendarDayIn(remindOn, zone);
      if (start < today || start >= today + 366 * 86_400_000) return "bad_reminder";
      remindAt = new Date(start);
    }
    const requestId = typeof input.requestId === "string" && /^[A-Za-z0-9_-]{8,100}$/.test(input.requestId) ? input.requestId : null;
    return (await this.repos.interactions.add(ctx.orgId, { leadId, userId: ctx.userId, channel: input.channel, note, happenedAt: at, remindAt, requestId })) ? "saved" : "missing";
  }

  async list(ctx: Ctx, leadId: string, limit = 20): Promise<InteractionRecord[]> {
    return this.repos.interactions.list(ctx.orgId, leadId, Math.min(50, Math.max(1, limit)));
  }

  dueReminders(ctx: Pick<Ctx, "orgId" | "userId">, now: Date = new Date()): Promise<DueTouchpoint[]> {
    return this.repos.interactions.dueReminders(ctx.orgId, ctx.userId, now, 50);
  }

  finishReminder(ctx: Ctx, id: string): Promise<boolean> {
    return this.repos.interactions.finishReminder(ctx.orgId, ctx.userId, id);
  }

  snoozeReminder(ctx: Ctx, id: string, days: number, now: Date = new Date()): Promise<boolean> {
    if (days !== 1 && days !== 3) return Promise.resolve(false);
    return this.repos.interactions.snoozeReminder(ctx.orgId, ctx.userId, id, new Date(now.getTime() + days * 86_400_000));
  }
}
