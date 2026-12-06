import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { campaignTargets, campaigns, emails, leadInteractions, leads } from "@/db/schema";
import type { CampaignCounts, CampaignInput, CampaignKind, CampaignRecord } from "@/lib/campaigns";
import { newId } from "@/lib/ids";
import type { CampaignRepository } from "../contracts/campaign";
import { rowsOf } from "./email-parts/shared";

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
}
