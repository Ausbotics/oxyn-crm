import { and, asc, desc, eq, isNotNull, isNull, lte } from "drizzle-orm";
import type { Db } from "@/db";
import { leadInteractions, leads, users } from "@/db/schema";
import { newId } from "@/lib/ids";
import type { DueTouchpoint, InteractionRecord } from "@/lib/interactions";
import type { InteractionRepository } from "../contracts/interaction";

export class DrizzleInteractionRepository implements InteractionRepository {
  constructor(private readonly db: Db) {}

  async add(orgId: string, i: Parameters<InteractionRepository["add"]>[1]): Promise<boolean> {
    // One statement that only inserts when the lead is in this organization.
    const [lead] = await this.db.select({ id: leads.id }).from(leads).where(and(eq(leads.orgId, orgId), eq(leads.id, i.leadId))).limit(1);
    if (!lead) return false;
    await this.db.insert(leadInteractions).values({ id: newId(), orgId, leadId: i.leadId, userId: i.userId, channel: i.channel, note: i.note, happenedAt: i.happenedAt, remindAt: i.remindAt ?? null });
    return true;
  }

  async list(orgId: string, leadId: string, limit: number): Promise<InteractionRecord[]> {
    return this.db
      .select({ id: leadInteractions.id, leadId: leadInteractions.leadId, userId: leadInteractions.userId, userName: users.name, channel: leadInteractions.channel, note: leadInteractions.note, happenedAt: leadInteractions.happenedAt, remindAt: leadInteractions.remindAt, reminderDoneAt: leadInteractions.reminderDoneAt })
      .from(leadInteractions)
      .leftJoin(users, eq(users.id, leadInteractions.userId))
      .where(and(eq(leadInteractions.orgId, orgId), eq(leadInteractions.leadId, leadId)))
      .orderBy(desc(leadInteractions.happenedAt))
      .limit(limit)
      .then((rows) => rows.map(({ reminderDoneAt, ...r }) => ({ ...r, reminderDone: reminderDoneAt !== null })));
  }

  async dueReminders(orgId: string, userId: string, now: Date, limit: number): Promise<DueTouchpoint[]> {
    const rows = await this.db
      .select({ id: leadInteractions.id, leadId: leadInteractions.leadId, email: leads.email, name: leads.name, channel: leadInteractions.channel, note: leadInteractions.note, dueAt: leadInteractions.remindAt })
      .from(leadInteractions)
      .innerJoin(leads, and(eq(leads.id, leadInteractions.leadId), eq(leads.orgId, orgId)))
      .where(and(eq(leadInteractions.orgId, orgId), eq(leadInteractions.userId, userId), isNotNull(leadInteractions.remindAt), isNull(leadInteractions.reminderDoneAt), lte(leadInteractions.remindAt, now)))
      .orderBy(asc(leadInteractions.remindAt))
      .limit(limit);
    return rows.map((r) => ({ ...r, dueAt: r.dueAt! }));
  }

  async finishReminder(orgId: string, userId: string, id: string): Promise<boolean> {
    const rows = await this.db
      .update(leadInteractions)
      .set({ reminderDoneAt: new Date() })
      .where(and(eq(leadInteractions.orgId, orgId), eq(leadInteractions.userId, userId), eq(leadInteractions.id, id), isNotNull(leadInteractions.remindAt), isNull(leadInteractions.reminderDoneAt)))
      .returning({ id: leadInteractions.id });
    return rows.length > 0;
  }

  async snoozeReminder(orgId: string, userId: string, id: string, until: Date): Promise<boolean> {
    const rows = await this.db
      .update(leadInteractions)
      .set({ remindAt: until, reminderDoneAt: null })
      .where(and(eq(leadInteractions.orgId, orgId), eq(leadInteractions.userId, userId), eq(leadInteractions.id, id), isNotNull(leadInteractions.remindAt)))
      .returning({ id: leadInteractions.id });
    return rows.length > 0;
  }
}
