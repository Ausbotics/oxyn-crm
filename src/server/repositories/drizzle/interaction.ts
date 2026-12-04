import { and, desc, eq } from "drizzle-orm";
import type { Db } from "@/db";
import { leadInteractions, leads, users } from "@/db/schema";
import { newId } from "@/lib/ids";
import type { InteractionRecord } from "@/lib/interactions";
import type { InteractionRepository } from "../contracts/interaction";

export class DrizzleInteractionRepository implements InteractionRepository {
  constructor(private readonly db: Db) {}

  async add(orgId: string, i: Parameters<InteractionRepository["add"]>[1]): Promise<boolean> {
    // One statement that only inserts when the lead is in this organization.
    const [lead] = await this.db.select({ id: leads.id }).from(leads).where(and(eq(leads.orgId, orgId), eq(leads.id, i.leadId))).limit(1);
    if (!lead) return false;
    await this.db.insert(leadInteractions).values({ id: newId(), orgId, leadId: i.leadId, userId: i.userId, channel: i.channel, note: i.note, happenedAt: i.happenedAt });
    return true;
  }

  async list(orgId: string, leadId: string, limit: number): Promise<InteractionRecord[]> {
    return this.db
      .select({ id: leadInteractions.id, leadId: leadInteractions.leadId, userId: leadInteractions.userId, userName: users.name, channel: leadInteractions.channel, note: leadInteractions.note, happenedAt: leadInteractions.happenedAt })
      .from(leadInteractions)
      .leftJoin(users, eq(users.id, leadInteractions.userId))
      .where(and(eq(leadInteractions.orgId, orgId), eq(leadInteractions.leadId, leadId)))
      .orderBy(desc(leadInteractions.happenedAt))
      .limit(limit);
  }
}
