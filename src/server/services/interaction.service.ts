import "server-only";
import { isChannel, MAX_INTERACTION_NOTE, type InteractionRecord } from "@/lib/interactions";
import type { Repositories } from "@/server/repositories";
import type { Ctx } from "./base";

/** Anyone in the organization can log a LinkedIn message, call, WhatsApp, meeting or informal chat on a lead, and read the history. */
export class InteractionService {
  constructor(private readonly repos: Repositories) {}

  /** `on` is a day (YYYY-MM-DD, not in the future); empty means now. */
  async log(ctx: Ctx, leadId: string, input: { channel: unknown; note: unknown; on?: unknown }, now: Date = new Date()): Promise<"saved" | "missing" | "bad_channel" | "empty" | "too_long" | "bad_date"> {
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
    return (await this.repos.interactions.add(ctx.orgId, { leadId, userId: ctx.userId, channel: input.channel, note, happenedAt: at })) ? "saved" : "missing";
  }

  async list(ctx: Ctx, leadId: string, limit = 20): Promise<InteractionRecord[]> {
    return this.repos.interactions.list(ctx.orgId, leadId, Math.min(50, Math.max(1, limit)));
  }
}
