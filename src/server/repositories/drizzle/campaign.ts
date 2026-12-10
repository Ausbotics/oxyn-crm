import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { campaignFields, campaignMemberTargets, campaignMetricEntries, campaignMetrics, campaignTargets, campaigns, emails, leadInteractions, leads } from "@/db/schema";
import type { CampaignCounts, CampaignField, CampaignInput, CampaignKind, CampaignMetric, CampaignRecord } from "@/lib/campaigns";
import { newId } from "@/lib/ids";
import type { CampaignRepository } from "../contracts/campaign";
import { rowsOf } from "./email-parts/shared";

export class DrizzleCampaignRepository implements CampaignRepository {
  constructor(private readonly db: Db) {}

  async find(orgId: string, id: string): Promise<CampaignRecord | null> {
    const [r] = await this.db.select().from(campaigns).where(and(eq(campaigns.orgId, orgId), eq(campaigns.id, id), isNull(campaigns.archivedAt))).limit(1);
    if (!r) return null;
    const targets = await this.db.select().from(campaignTargets).where(eq(campaignTargets.campaignId, id));
    return { id: r.id, name: r.name, tag: r.tag, startsOn: r.startsOn, endsOn: r.endsOn, createdBy: r.createdBy, createdAt: r.createdAt, archivedAt: r.archivedAt, targets: targets.map((t) => ({ kind: t.kind as CampaignKind, target: t.target })) };
  }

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
    const targets = sql.join(
      input.targets.map((t) => sql`(${newId()}, ${t.kind}, ${t.target}::int)`),
      sql`, `,
    );
    const [row] = rowsOf<{ created_at: Date | string }>(
      await this.db.execute(sql`
        with c as (
          insert into ${campaigns} (id, org_id, name, tag, starts_on, ends_on, created_by)
          values (${id}, ${orgId}, ${input.name}, ${input.tag}, ${input.startsOn}::date, ${input.endsOn}::date, ${createdBy})
          returning id, created_at
        ), t as (
          insert into ${campaignTargets} (id, campaign_id, kind, target)
          select x.id, c.id, x.kind, x.target from c, (values ${targets}) as x(id, kind, target)
        )
        select created_at from c`),
    );
    return { ...input, id, createdBy, createdAt: new Date(row.created_at), archivedAt: null };
  }

  async update(orgId: string, id: string, input: CampaignInput): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const rows = await tx.update(campaigns).set({ name: input.name, tag: input.tag, startsOn: input.startsOn, endsOn: input.endsOn }).where(and(eq(campaigns.orgId, orgId), eq(campaigns.id, id), isNull(campaigns.archivedAt))).returning({ id: campaigns.id });
      if (rows.length === 0) return false;
      await tx.delete(campaignTargets).where(eq(campaignTargets.campaignId, id));
      if (input.targets.length > 0) await tx.insert(campaignTargets).values(input.targets.map((t) => ({ id: newId(), campaignId: id, kind: t.kind, target: t.target })));
      return true;
    });
  }

  async archive(orgId: string, id: string): Promise<boolean> {
    const rows = await this.db.update(campaigns).set({ archivedAt: new Date() }).where(and(eq(campaigns.orgId, orgId), eq(campaigns.id, id))).returning({ id: campaigns.id });
    return rows.length > 0;
  }

  async counts(orgId: string, w: { from: Date; to: Date; tag: string | null }): Promise<CampaignCounts> {
    return (await this.countsMany(orgId, [{ id: "one", ...w }])).get("one") ?? { byKind: {}, byPerson: [] };
  }

  async countsMany(orgId: string, windows: { id: string; from: Date; to: Date; tag: string | null }[]): Promise<Map<string, CampaignCounts>> {
    const out = new Map<string, CampaignCounts>(windows.map((w) => [w.id, { byKind: {}, byPerson: [] }]));
    if (windows.length === 0) return out;
    const w = sql.join(
      windows.map((x) => sql`(${x.id}, ${x.from.toISOString()}::timestamptz, ${x.to.toISOString()}::timestamptz, ${x.tag?.trim() ? x.tag.trim().toLowerCase() : null}::text)`),
      sql`, `,
    );
    const tagged = sql`(w.tag is null or position(',' || w.tag || ',' in ',' || lower(regexp_replace(btrim(coalesce(l.tags, '')), '[[:space:]]*,[[:space:]]*', ',', 'g')) || ',') > 0)`;
    const rows = rowsOf<{ cid: string; user_id: string | null; kind: string; n: number | string }>(
      await this.db.execute(sql`
        with w (cid, f, t, tag) as (values ${w}),
        mail as (
          select w.cid, e.owner_id as user_id, 'email'::text as kind, count(*)::int as n
          from w
          join ${emails} e on e.org_id = ${orgId} and e.sent_at >= w.f and e.sent_at < w.t
          left join ${leads} l on w.tag is not null and l.org_id = ${orgId} and lower(l.email) = lower(e.recipient_email)
          where ${tagged}
          group by w.cid, e.owner_id
        ),
        touch as (
          select w.cid, i.user_id, i.channel::text as kind, count(*)::int as n
          from w
          join ${leadInteractions} i on i.org_id = ${orgId} and i.happened_at >= w.f and i.happened_at < w.t
          join ${leads} l on l.id = i.lead_id and l.org_id = ${orgId}
          where ${tagged}
          group by w.cid, i.user_id, i.channel
        )
        select cid, user_id, kind, n from mail
        union all
        select cid, user_id, kind, n from touch`),
    );
    for (const r of rows) {
      const c = out.get(r.cid);
      if (!c) continue;
      const kind = r.kind as CampaignKind;
      const n = Number(r.n);
      c.byKind[kind] = (c.byKind[kind] ?? 0) + n;
      if (r.user_id) c.byPerson.push({ userId: r.user_id, kind, n });
    }
    return out;
  }

  async metricsMany(campaignIds: string[]): Promise<Map<string, CampaignMetric[]>> {
    const out = new Map<string, CampaignMetric[]>(campaignIds.map((id) => [id, []]));
    if (campaignIds.length === 0) return out;
    const ms = await this.db.select().from(campaignMetrics).where(inArray(campaignMetrics.campaignId, campaignIds)).orderBy(asc(campaignMetrics.position), asc(campaignMetrics.createdAt));
    if (ms.length === 0) return out;
    const es = await this.db.select({ metricId: campaignMetricEntries.metricId, day: campaignMetricEntries.day, value: campaignMetricEntries.value }).from(campaignMetricEntries).where(inArray(campaignMetricEntries.metricId, ms.map((m) => m.id))).orderBy(asc(campaignMetricEntries.day));
    const by = new Map<string, CampaignMetric["entries"]>();
    for (const e of es) (by.get(e.metricId) ?? by.set(e.metricId, []).get(e.metricId)!).push({ day: e.day, value: e.value });
    for (const m of ms) out.get(m.campaignId)?.push({ id: m.id, name: m.name, unit: m.unit, baseline: m.baseline, target: m.target, entries: by.get(m.id) ?? [] });
    return out;
  }

  async countMetrics(campaignId: string): Promise<number> {
    const [r] = await this.db.select({ n: sql<number>`count(*)::int` }).from(campaignMetrics).where(eq(campaignMetrics.campaignId, campaignId));
    return Number(r?.n ?? 0);
  }

  async addMetric(campaignId: string, v: { name: string; unit: string | null; baseline: number | null; target: number | null }): Promise<void> {
    await this.db.insert(campaignMetrics).values({ id: newId(), campaignId, ...v, position: await this.countMetrics(campaignId) });
  }

  async updateMetric(campaignId: string, metricId: string, v: { name: string; unit: string | null; baseline: number | null; target: number | null }): Promise<boolean> {
    const rows = await this.db.update(campaignMetrics).set(v).where(and(eq(campaignMetrics.campaignId, campaignId), eq(campaignMetrics.id, metricId))).returning({ id: campaignMetrics.id });
    return rows.length > 0;
  }

  async removeMetric(campaignId: string, metricId: string): Promise<boolean> {
    const rows = await this.db.delete(campaignMetrics).where(and(eq(campaignMetrics.campaignId, campaignId), eq(campaignMetrics.id, metricId))).returning({ id: campaignMetrics.id });
    return rows.length > 0;
  }

  async hasMetric(campaignId: string, metricId: string): Promise<boolean> {
    const rows = await this.db.select({ id: campaignMetrics.id }).from(campaignMetrics).where(and(eq(campaignMetrics.campaignId, campaignId), eq(campaignMetrics.id, metricId))).limit(1);
    return rows.length > 0;
  }

  async upsertEntry(metricId: string, day: string, value: number, userId: string): Promise<void> {
    await this.db.insert(campaignMetricEntries).values({ id: newId(), metricId, day, value, recordedBy: userId }).onConflictDoUpdate({ target: [campaignMetricEntries.metricId, campaignMetricEntries.day], set: { value, recordedBy: userId, recordedAt: new Date() } });
  }

  async deleteEntry(campaignId: string, metricId: string, day: string): Promise<boolean> {
    if (!(await this.hasMetric(campaignId, metricId))) return false;
    const rows = await this.db.delete(campaignMetricEntries).where(and(eq(campaignMetricEntries.metricId, metricId), eq(campaignMetricEntries.day, day))).returning({ id: campaignMetricEntries.id });
    return rows.length > 0;
  }

  async myTargets(campaignId: string, userId: string): Promise<{ kind: string; target: number }[]> {
    return this.db.select({ kind: campaignMemberTargets.kind, target: campaignMemberTargets.target }).from(campaignMemberTargets).where(and(eq(campaignMemberTargets.campaignId, campaignId), eq(campaignMemberTargets.userId, userId)));
  }

  async setMyTargets(campaignId: string, userId: string, set: { kind: string; target: number }[], clear: string[]): Promise<void> {
    if (clear.length) await this.db.delete(campaignMemberTargets).where(and(eq(campaignMemberTargets.campaignId, campaignId), eq(campaignMemberTargets.userId, userId), inArray(campaignMemberTargets.kind, clear)));
    if (set.length) await this.db.insert(campaignMemberTargets).values(set.map((t) => ({ id: newId(), campaignId, userId, kind: t.kind, target: t.target }))).onConflictDoUpdate({ target: [campaignMemberTargets.campaignId, campaignMemberTargets.userId, campaignMemberTargets.kind], set: { target: sql`excluded.target` } });
  }

  async fields(campaignId: string): Promise<CampaignField[]> {
    return this.db.select({ id: campaignFields.id, label: campaignFields.label, value: campaignFields.value }).from(campaignFields).where(eq(campaignFields.campaignId, campaignId)).orderBy(asc(campaignFields.position), asc(campaignFields.id));
  }

  async countFields(campaignId: string): Promise<number> {
    const [r] = await this.db.select({ n: sql<number>`count(*)::int` }).from(campaignFields).where(eq(campaignFields.campaignId, campaignId));
    return Number(r?.n ?? 0);
  }

  async addField(campaignId: string, v: { label: string; value: string }): Promise<void> {
    await this.db.insert(campaignFields).values({ id: newId(), campaignId, ...v, position: await this.countFields(campaignId) });
  }

  async updateField(campaignId: string, fieldId: string, v: { label: string; value: string }): Promise<boolean> {
    const rows = await this.db.update(campaignFields).set(v).where(and(eq(campaignFields.campaignId, campaignId), eq(campaignFields.id, fieldId))).returning({ id: campaignFields.id });
    return rows.length > 0;
  }

  async removeField(campaignId: string, fieldId: string): Promise<boolean> {
    const rows = await this.db.delete(campaignFields).where(and(eq(campaignFields.campaignId, campaignId), eq(campaignFields.id, fieldId))).returning({ id: campaignFields.id });
    return rows.length > 0;
  }
}
