import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "@/db";
import { leadAccessLinks, leads, users } from "@/db/schema";
import type { AccessLinkRecord } from "@/lib/access-links";
import type { AccessLinkRepository } from "../contracts/access-link";
import { rowsOf } from "./email-parts/shared";

const maker = alias(users, "maker");
const revoker = alias(users, "revoker");

export class DrizzleAccessLinkRepository implements AccessLinkRepository {
  constructor(private readonly db: Db) {}

  async add(orgId: string, i: Parameters<AccessLinkRepository["add"]>[1]): Promise<boolean> {
    // Insert through the lead so a link can only be kept for a lead in this organization.
    const rows = rowsOf<{ id: string }>(
      await this.db.execute(sql`
        insert into ${leadAccessLinks} (id, org_id, lead_id, person, url, created_by, created_at, expires_at)
        select ${i.id}, l.org_id, l.id, ${i.person}, ${i.url}, ${i.createdBy}, ${i.createdAt.toISOString()}::timestamptz, ${i.expiresAt.toISOString()}::timestamptz
        from ${leads} l
        where l.org_id = ${orgId} and l.id = ${i.leadId}
        on conflict (id) do nothing
        returning id`),
    );
    return rows.length > 0;
  }

  private select() {
    return this.db
      .select({
        id: leadAccessLinks.id,
        leadId: leadAccessLinks.leadId,
        person: leadAccessLinks.person,
        url: leadAccessLinks.url,
        createdBy: leadAccessLinks.createdBy,
        createdByName: maker.name,
        createdAt: leadAccessLinks.createdAt,
        expiresAt: leadAccessLinks.expiresAt,
        revokedAt: leadAccessLinks.revokedAt,
        revokedByName: revoker.name,
      })
      .from(leadAccessLinks)
      .leftJoin(maker, eq(maker.id, leadAccessLinks.createdBy))
      .leftJoin(revoker, eq(revoker.id, leadAccessLinks.revokedBy));
  }

  async list(orgId: string, leadId: string, limit: number): Promise<AccessLinkRecord[]> {
    return this.select()
      .where(and(eq(leadAccessLinks.orgId, orgId), eq(leadAccessLinks.leadId, leadId)))
      .orderBy(desc(leadAccessLinks.createdAt))
      .limit(limit);
  }

  async find(orgId: string, id: string): Promise<AccessLinkRecord | null> {
    const [row] = await this.select()
      .where(and(eq(leadAccessLinks.orgId, orgId), eq(leadAccessLinks.id, id)))
      .limit(1);
    return row ?? null;
  }

  async markRevoked(orgId: string, id: string, userId: string, at: Date): Promise<boolean> {
    const rows = await this.db
      .update(leadAccessLinks)
      .set({ revokedAt: at, revokedBy: userId })
      .where(and(eq(leadAccessLinks.orgId, orgId), eq(leadAccessLinks.id, id), isNull(leadAccessLinks.revokedAt)))
      .returning({ id: leadAccessLinks.id });
    return rows.length > 0;
  }
}
