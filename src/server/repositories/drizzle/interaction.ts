import { and, asc, desc, eq, isNotNull, isNull, lte, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { leadInteractions, leads, users } from "@/db/schema";
import { newId } from "@/lib/ids";
import type { DueTouchpoint, InteractionRecord } from "@/lib/interactions";
import type { InteractionRepository } from "../contracts/interaction";
import { errCode, FK_FAILED, rowsOf } from "./email-parts/shared";

export class DrizzleInteractionRepository implements InteractionRepository {
  constructor(private readonly db: Db) {}

  async add(orgId: string, i: Parameters<InteractionRepository["add"]>[1]): Promise<boolean> {
    const requestId = i.requestId ?? null;
    let rows: { id: string }[];
    try {
      rows = rowsOf<{ id: string }>(
        await this.db.execute(sql`
          insert into ${leadInteractions} (id, org_id, lead_id, user_id, channel, note, happened_at, remind_at, request_id)
          select ${newId()}, l.org_id, l.id, ${i.userId}, ${i.channel}, ${i.note}, ${i.happenedAt.toISOString()}::timestamptz, ${i.remindAt ? i.remindAt.toISOString() : null}::timestamptz, ${requestId}
          from ${leads} l
          where l.org_id = ${orgId} and l.id = ${i.leadId}
          on conflict (org_id, request_id) where request_id is not null do nothing
          returning id`),
      );
    } catch (err) {
      if (errCode(err) === FK_FAILED) return false;
      throw err;
    }
    if (rows.length > 0) return true;
    if (!requestId) return false;
    const [seen] = await this.db.select({ id: leadInteractions.id }).from(leadInteractions).where(and(eq(leadInteractions.orgId, orgId), eq(leadInteractions.requestId, requestId))).limit(1);
    return Boolean(seen);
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
      .set({ remindAt: until })
      .where(and(eq(leadInteractions.orgId, orgId), eq(leadInteractions.userId, userId), eq(leadInteractions.id, id), isNotNull(leadInteractions.remindAt), isNull(leadInteractions.reminderDoneAt)))
      .returning({ id: leadInteractions.id });
    return rows.length > 0;
  }
}
