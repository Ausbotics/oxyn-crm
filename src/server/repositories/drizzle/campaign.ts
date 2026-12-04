import { and, desc, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import type { Db } from "@/db";
import { campaignTargets, campaigns, emails, leadInteractions, leads } from "@/db/schema";
import type { CampaignCounts, CampaignInput, CampaignRecord } from "@/lib/campaigns";
import { newId } from "@/lib/ids";
import type { CampaignRepository } from "../contracts/campaign";

export class DrizzleCampaignRepository implements CampaignRepository {
  constructor(private readonly db: Db) {}

  async list(orgId: string, limit: number): Promise<CampaignRecord[]> {
    const rows = await this.db.select().from(campaigns).where(and(eq(campaigns.orgId, orgId), isNull(campaigns.archivedAt))).orderBy(desc(campaigns.startsOn), desc(campaigns.id)).limit(limit);
    if (rows.length === 0) return [];
    const targets = await this.db.select().from(campaignTargets).where(inArray(campaignTargets.campaignId, rows.map((r) => r.id)));
    return rows.map((r) => ({
      id: r.id, name: r.name, tag: r.tag, startsOn: r.startsOn, endsOn: r.endsOn, createdBy: r.createdBy, createdAt: r.createdAt, archivedAt: r.archivedAt,
      targets: targets.filter((t) => t.campaignId === r.id).map((t) => ({ kind: t.kind as CampaignRecord["targets"][number]["kind"], target: t.target })),
    }));
  }

  async count(orgId: string): Promise<number> {
    const [r] = await this.db.select({ n: sql<number>`count(*)::int` }).from(campaigns).where(and(eq(campaigns.orgId, orgId), isNull(campaigns.archivedAt)));
    return Number(r?.n ?? 0);
  }

  async create(orgId: string, createdBy: string, input: CampaignInput): Promise<CampaignRecord> {
    const id = newId();
    const [row] = await this.db.insert(campaigns).values({ id, orgId, name: input.name, tag: input.tag, startsOn: input.startsOn, endsOn: input.endsOn, createdBy }).returning();
    await this.db.insert(campaignTargets).values(input.targets.map((t) => ({ id: newId(), campaignId: id, kind: t.kind, target: t.target })));
    return { ...input, id, createdBy, createdAt: row.createdAt, archivedAt: null };
  }

  async archive(orgId: string, id: string): Promise<boolean> {
    const rows = await this.db.update(campaigns).set({ archivedAt: new Date() }).where(and(eq(campaigns.orgId, orgId), eq(campaigns.id, id))).returning({ id: campaigns.id });
    return rows.length > 0;
  }

  async counts(orgId: string, w: { from: Date; to: Date; tag: string | null }): Promise<CampaignCounts> {
    // Only leads with the tag (when the campaign has one): a whole tag in the comma separated list, any capitals.
    const taggedLead = (address: SQL): SQL =>
      w.tag
        ? sql`exists (select 1 from ${leads} tl where tl.org_id = ${orgId} and lower(tl.email) = lower(${address}) and exists (select 1 from unnest(string_to_array(tl.tags, ',')) tg where lower(btrim(tg)) = lower(${w.tag})))`
        : sql`true`;
    const mail = await this.db
      .select({ userId: emails.ownerId, n: sql<number>`count(*)::int` })
      .from(emails)
      .where(and(eq(emails.orgId, orgId), sql`${emails.sentAt} >= ${w.from.toISOString()}::timestamptz and ${emails.sentAt} < ${w.to.toISOString()}::timestamptz`, taggedLead(sql`${emails.recipientEmail}`)))
      .groupBy(emails.ownerId);
    const touch = await this.db
      .select({ userId: leadInteractions.userId, kind: leadInteractions.channel, n: sql<number>`count(*)::int` })
      .from(leadInteractions)
      .innerJoin(leads, and(eq(leads.id, leadInteractions.leadId), eq(leads.orgId, orgId)))
      .where(and(eq(leadInteractions.orgId, orgId), sql`${leadInteractions.happenedAt} >= ${w.from.toISOString()}::timestamptz and ${leadInteractions.happenedAt} < ${w.to.toISOString()}::timestamptz`, taggedLead(sql`${leads.email}`)))
      .groupBy(leadInteractions.userId, leadInteractions.channel);
    const byKind: CampaignCounts["byKind"] = {};
    const byPerson: CampaignCounts["byPerson"] = [];
    for (const m of mail) {
      byKind.email = (byKind.email ?? 0) + Number(m.n);
      byPerson.push({ userId: m.userId, kind: "email", n: Number(m.n) });
    }
    for (const t of touch) {
      byKind[t.kind] = (byKind[t.kind] ?? 0) + Number(t.n);
      if (t.userId) byPerson.push({ userId: t.userId, kind: t.kind, n: Number(t.n) });
    }
    return { byKind, byPerson };
  }
}
