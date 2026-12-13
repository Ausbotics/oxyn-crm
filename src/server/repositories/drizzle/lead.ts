import { and, asc, desc, eq, gt, gte, ilike, isNotNull, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import type { Db } from "@/db";
import { companies, emails, leadInteractions, leadStageEvents, leads } from "@/db/schema";
import { lastSentOf, rowsOf } from "./email-parts/shared";
import { newId } from "@/lib/ids";
import { LEAD_HOLD_MS, LEAD_STAGES, leadState, type LeadFilters, type LeadFollowUp, type LeadInput, type LeadRecord, type LeadStage } from "@/lib/leads";
import type { Pipeline } from "@/lib/deals";
import { followUpDue } from "./shared/follow-up-due";
import type { LeadChoices, LeadCounts, LeadListItem, LeadRepository, LeadSaveResult } from "../contracts/lead";

function dueFor(orgId: string, ownerId: string, now = new Date()): SQL {
  return and(eq(emails.orgId, orgId), eq(emails.ownerId, ownerId), followUpDue(now))!;
}

function heldNow(now = Date.now()): SQL {
  return and(isNull(leads.contactedAt), isNotNull(leads.heldAt), gt(leads.heldAt, new Date(now - LEAD_HOLD_MS)))!;
}
function contactedNow(): SQL {
  return isNotNull(leads.contactedAt);
}
function openNow(now = Date.now()): SQL {
  return and(isNull(leads.contactedAt), or(isNull(leads.heldAt), lte(leads.heldAt, new Date(now - LEAD_HOLD_MS))))!;
}

const escapeLike = (v: string) => v.replace(/[\\%_]/g, "\\$&");

function hasTag(tag: string): SQL {
  const t = escapeLike(tag);
  return or(
    ilike(leads.tags, t),
    ilike(leads.tags, `${t},%`),
    ilike(leads.tags, `${t}, %`),
    ilike(leads.tags, `%,${t}`),
    ilike(leads.tags, `%, ${t}`),
    ilike(leads.tags, `%,${t},%`),
    ilike(leads.tags, `%, ${t},%`),
    ilike(leads.tags, `%,${t}, %`),
    ilike(leads.tags, `%, ${t}, %`),
  )!;
}

function scoped(orgId: string, f: LeadFilters | null, me: string): SQL {
  const parts: (SQL | undefined)[] = [eq(leads.orgId, orgId)];
  if (f) {
    const now = Date.now();
    const heldOrContacted = or(heldNow(now), contactedNow());
    if (f.tab === "open") parts.push(openNow(now));
    if (f.tab === "held") parts.push(heldNow(now));
    if (f.tab === "contacted") parts.push(contactedNow());
    if (f.tab === "mine") parts.push(and(eq(leads.heldBy, me), heldOrContacted));
    if (f.q) {
      const like = `%${escapeLike(f.q)}%`;
      parts.push(or(ilike(leads.email, like), ilike(leads.name, like), ilike(leads.company, like)));
    }
    if (f.company) parts.push(eq(leads.company, f.company));
    if (f.industry) parts.push(eq(leads.industry, f.industry));
    if (f.country) parts.push(eq(leads.country, f.country));
    if (f.source) parts.push(eq(leads.source, f.source));
    if (f.tag) parts.push(hasTag(f.tag));
    if (f.by) parts.push(and(eq(leads.heldBy, f.by), heldOrContacted));
    if (f.added) parts.push(eq(leads.addedBy, f.added));
    if (f.stage) parts.push(eq(leads.stage, f.stage as LeadStage));
  }
  return and(...parts)!;
}

const cols = {
  id: leads.id,
  email: leads.email,
  name: leads.name,
  company: leads.company,
  title: leads.title,
  phone: leads.phone,
  website: leads.website,
  linkedin: leads.linkedin,
  city: leads.city,
  country: leads.country,
  industry: leads.industry,
  source: leads.source,
  tags: leads.tags,
  notes: leads.notes,
  createdAt: leads.createdAt,
  addedBy: leads.addedBy,
  heldBy: leads.heldBy,
  heldAt: leads.heldAt,
  contactedAt: leads.contactedAt,
  emailId: leads.emailId,
  stage: leads.stage,
  stageAt: leads.stageAt,
  dealValue: leads.dealValue,
  closeOn: leads.closeOn,
  companyId: leads.companyId,
  verifiedAt: leads.verifiedAt,
  verifiedBy: leads.verifiedBy,
};

const asRecord = <R extends { heldAt: Date | null; contactedAt: Date | null }>(r: R, now = Date.now()) => ({ ...r, state: leadState(r, now) });

const details = (v: LeadInput) => ({
  email: v.email,
  name: v.name,
  company: v.company,
  title: v.title,
  phone: v.phone,
  website: v.website,
  linkedin: v.linkedin,
  city: v.city,
  country: v.country,
  industry: v.industry,
  source: v.source,
  tags: v.tags,
  notes: v.notes,
});

function codeOf(err: unknown): string | undefined {
  return (err as { cause?: { code?: string } })?.cause?.code ?? (err as { code?: string })?.code;
}

/** The lead's company text with spaces tidied, the way company names are matched (case ignored). */
const tidyCompany = (l: string) => sql.raw(`regexp_replace(trim(${l}.company), '\\s+', ' ', 'g')`);
/** A plausible bare host from the lead's website, else null. Same rule as toDomain() in lib/companies. */
const domainOf = (l: string) =>
  sql.raw(`(select d from (select regexp_replace(regexp_replace(lower(trim(${l}.website)), '^[a-z]+://', ''), '^www\\.|[/:?#].*$', '', 'g') as d) x where d ~ '^[a-z0-9-]+(\\.[a-z0-9-]+)*\\.[a-z]{2,}$')`);

const LINK_CHUNK = 1000;

export class DrizzleLeadRepository implements LeadRepository {
  constructor(private readonly db: Db) {}

  /**
   * Points each lead's company_id at the company named in its `company` text, creating any company that
   * doesn't exist yet (with the domain from the lead's website when no other company uses it). A lead with
   * no company text is unlinked. Then fills the company's blank website, domain, industry, city and country
   * from its leads (never overwriting). Runs after every create, update and import, so the two never drift apart.
   */
  private async linkCompanies(orgId: string, ids: string[], createdBy: string | null): Promise<void> {
    for (let i = 0; i < ids.length; i += LINK_CHUNK) {
      const some = sql.join(ids.slice(i, i + LINK_CHUNK).map((id) => sql`${id}`), sql`, `);
      await this.db.execute(sql`
        insert into ${companies} (id, org_id, name, domain, website, created_by)
        select gen_random_uuid()::text, ${orgId}, name,
          case when domain is not null and rn = 1 and not exists (select 1 from ${companies} c where c.org_id = ${orgId} and c.domain = d.domain) then domain end,
          website, ${createdBy}
        from (
          select u.*, row_number() over (partition by u.domain order by lower(u.name)) as rn
          from (
            select distinct on (lower(name)) name, domain, website
            from (
              select left(${tidyCompany("l")}, 200) as name, ${domainOf("l")} as domain, nullif(trim(l.website), '') as website
              from ${leads} l
              where l.org_id = ${orgId} and l.id in (${some}) and nullif(trim(l.company), '') is not null
            ) n
            where not exists (select 1 from ${companies} c where c.org_id = ${orgId} and lower(c.name) = lower(n.name))
            order by lower(name), domain nulls last
          ) u
        ) d
        on conflict do nothing`);
      await this.db.execute(sql`
        update ${leads} l
        set company_id = (select c.id from ${companies} c where c.org_id = l.org_id and lower(c.name) = lower(left(${tidyCompany("l")}, 200)))
        where l.org_id = ${orgId} and l.id in (${some})`);
      // Fill the linked company's blank website, domain, industry, city and country from its leads, so one
      // lead save leaves both rows complete. Never overwrites a value already on the company.
      await this.db.execute(sql`
        update ${companies} c set
          website = coalesce(c.website, s.website),
          domain = coalesce(c.domain, case when s.domain is not null and s.rn = 1
            and not exists (select 1 from ${companies} o where o.org_id = ${orgId} and o.domain = s.domain) then s.domain end),
          industry = coalesce(c.industry, s.industry),
          city = coalesce(c.city, s.city),
          country = coalesce(c.country, s.country),
          updated_at = now()
        from (
          select g.*, row_number() over (partition by g.domain order by g.company_id) as rn
          from (
            select l.company_id,
              (array_agg(nullif(trim(l.website), '') order by l.created_at desc) filter (where nullif(trim(l.website), '') is not null))[1] as website,
              (array_agg(${domainOf("l")} order by l.created_at desc) filter (where ${domainOf("l")} is not null))[1] as domain,
              (array_agg(nullif(trim(l.industry), '') order by l.created_at desc) filter (where nullif(trim(l.industry), '') is not null))[1] as industry,
              (array_agg(nullif(trim(l.city), '') order by l.created_at desc) filter (where nullif(trim(l.city), '') is not null))[1] as city,
              (array_agg(nullif(trim(l.country), '') order by l.created_at desc) filter (where nullif(trim(l.country), '') is not null))[1] as country
            from ${leads} l
            where l.org_id = ${orgId} and l.id in (${some}) and l.company_id is not null
            group by l.company_id
          ) g
        ) s
        where c.id = s.company_id and c.org_id = ${orgId}
          and ((c.website is null and s.website is not null) or (c.domain is null and s.domain is not null)
            or (c.industry is null and s.industry is not null) or (c.city is null and s.city is not null)
            or (c.country is null and s.country is not null))`);
    }
  }

  async byCompany(orgId: string, companyId: string, limit: number): Promise<{ total: number; rows: LeadRecord[] }> {
    const where = and(eq(leads.orgId, orgId), eq(leads.companyId, companyId));
    const [[count], rows] = await Promise.all([
      this.db.select({ n: sql<number>`count(*)::int` }).from(leads).where(where),
      this.db.select(cols).from(leads).where(where).orderBy(desc(leads.createdAt), desc(leads.id)).limit(limit),
    ]);
    const now = Date.now();
    return { total: Number(count?.n ?? 0), rows: rows.map((r) => asRecord(r, now)) };
  }

  async list(orgId: string, filters: LeadFilters, viewerId: string, page: { limit: number; offset: number }): Promise<LeadListItem[]> {
    const due = this.db
      .select({ j: sql`json_build_object('emailId', coalesce(${lastSentOf(orgId, emails.id, "id")}, ${emails.id}), 'step', coalesce(${lastSentOf(orgId, emails.id, "step")}, ${emails.step}), 'subject', ${emails.label})` })
      .from(emails)
      .where(and(dueFor(orgId, viewerId), sql`lower(${emails.recipientEmail}) = lower(${leads.email})`))
      .orderBy(asc(emails.followUpAt))
      .limit(1);
    const followUp = sql<LeadFollowUp | null>`CASE WHEN ${leads.heldBy} = ${viewerId} AND ${leads.contactedAt} IS NOT NULL THEN (${due}) END`;
    const activities = sql<number>`(
      (select count(*) from ${emails} em where em.org_id = ${leads.orgId} and em.sent_at is not null and lower(em.recipient_email) = lower(${leads.email}))
      + (select count(*) from ${leadInteractions} li where li.lead_id = ${leads.id} and li.org_id = ${leads.orgId})
    )::int`;
    const rows = await this.db
      .select({ ...cols, followUp, activities })
      .from(leads)
      .where(scoped(orgId, filters, viewerId))
      // In All: open leads first, then ones being written to, then contacted; newest first within each.
      .orderBy(
        ...(filters.tab === "all" ? [sql`CASE WHEN ${contactedNow()} THEN 2 WHEN ${heldNow()} THEN 1 ELSE 0 END`] : []),
        desc(leads.createdAt),
        desc(leads.id),
      )
      .limit(page.limit)
      .offset(page.offset);
    const now = Date.now();
    return rows.map((r) => ({ ...asRecord(r, now), followUp: (typeof r.followUp === "string" ? JSON.parse(r.followUp) : r.followUp) ?? null, activities: Number(r.activities ?? 0) }));
  }

  async count(orgId: string, filters: LeadFilters, viewerId: string): Promise<number> {
    const [row] = await this.db.select({ n: sql<number>`count(*)::int` }).from(leads).where(scoped(orgId, filters, viewerId));
    return Number(row?.n ?? 0);
  }

  async total(orgId: string): Promise<number> {
    const [row] = await this.db.select({ n: sql<number>`count(*)::int` }).from(leads).where(eq(leads.orgId, orgId));
    return Number(row?.n ?? 0);
  }

  async counts(orgId: string, viewerId: string, since: Date): Promise<LeadCounts> {
    const now = Date.now();
    const mine = eq(leads.heldBy, viewerId);
    const n = (where: SQL | undefined) => sql<number>`count(*) filter (where ${where})::int`;
    const [row] = await this.db
      .select({
        open: n(openNow(now)),
        held: n(heldNow(now)),
        contacted: n(contactedNow()),
        mine: n(and(mine, or(heldNow(now), contactedNow()))),
        mineContacted: n(and(mine, contactedNow())),
        mineSince: n(and(mine, contactedNow(), gte(leads.contactedAt, since))),
        ...Object.fromEntries(LEAD_STAGES.map((st) => [`stage_${st}`, n(eq(leads.stage, st))])),
      })
      .from(leads)
      .where(eq(leads.orgId, orgId));
    const z = (v: number | undefined) => Number(v ?? 0);
    const counted = (row ?? {}) as Record<string, number | undefined>;
    const stages = Object.fromEntries(LEAD_STAGES.map((st) => [st, z(counted[`stage_${st}`])])) as Record<LeadStage, number>;
    return { open: z(row?.open), held: z(row?.held), contacted: z(row?.contacted), mine: z(row?.mine), mineContacted: z(row?.mineContacted), mineSince: z(row?.mineSince), stages };
  }

  async heldBy(orgId: string, userId: string, limit: number): Promise<LeadRecord[]> {
    const rows = await this.db
      .select(cols)
      .from(leads)
      .where(and(eq(leads.orgId, orgId), eq(leads.heldBy, userId), heldNow()))
      .orderBy(asc(leads.heldAt))
      .limit(limit);
    return rows.map((r) => asRecord(r));
  }

  async choices(orgId: string, limit: number): Promise<LeadChoices> {
    const distinct = async (col: typeof leads.company | typeof leads.industry | typeof leads.country | typeof leads.source) => {
      const rows = await this.db.selectDistinct({ v: col }).from(leads).where(and(eq(leads.orgId, orgId), isNotNull(col))).orderBy(col).limit(limit);
      return rows.map((r) => r.v ?? "").filter((v) => v.trim() !== "");
    };
    const tags = async () => {
      const rows = await this.db.selectDistinct({ v: leads.tags }).from(leads).where(and(eq(leads.orgId, orgId), isNotNull(leads.tags))).limit(limit * 5);
      const seen = new Map<string, string>();
      for (const r of rows)
        for (const t of (r.v ?? "").split(",")) {
          const tag = t.trim();
          if (tag && !seen.has(tag.toLowerCase())) seen.set(tag.toLowerCase(), tag);
        }
      return [...seen.values()].sort((x, y) => x.localeCompare(y)).slice(0, limit);
    };
    const [companies, industries, countries, sources, tagList] = await Promise.all([
      distinct(leads.company),
      distinct(leads.industry),
      distinct(leads.country),
      distinct(leads.source),
      tags(),
    ]);
    return { companies, industries, countries, sources, tags: tagList };
  }

  async find(orgId: string, id: string): Promise<LeadRecord | null> {
    const [row] = await this.db.select(cols).from(leads).where(and(eq(leads.orgId, orgId), eq(leads.id, id))).limit(1);
    return row ? asRecord(row) : null;
  }

  async create(orgId: string, addedBy: string, input: LeadInput): Promise<{ result: "saved"; id: string } | { result: "taken" }> {
    const id = newId();
    try {
      await this.db.insert(leads).values({ id, orgId, ...details(input), addedBy });
      await this.linkCompanies(orgId, [id], addedBy);
      return { result: "saved", id };
    } catch (err) {
      if (codeOf(err) === "23505") return { result: "taken" };
      throw err;
    }
  }

  async update(orgId: string, id: string, input: LeadInput): Promise<LeadSaveResult> {
    try {
      const [done] = await this.db
        .update(leads)
        .set(details(input))
        .where(and(eq(leads.orgId, orgId), eq(leads.id, id), or(sql`lower(${leads.email}) = ${input.email}`, openNow())))
        .returning({ id: leads.id });
      if (done) {
        await this.linkCompanies(orgId, [id], null);
        return "saved";
      }
    } catch (err) {
      if (codeOf(err) === "23505") return "taken";
      throw err;
    }
    return (await this.find(orgId, id)) ? "locked" : "missing";
  }

  async insertMany(orgId: string, addedBy: string, inputs: LeadInput[]): Promise<number> {
    if (!inputs.length) return 0;
    const res = await this.db
      .insert(leads)
      .values(inputs.map((v) => ({ id: newId(), orgId, ...details(v), addedBy })))
      .onConflictDoNothing()
      .returning({ id: leads.id });
    await this.linkCompanies(orgId, res.map((r) => r.id), addedBy);
    return res.length;
  }

  async deleteOpen(orgId: string, id: string): Promise<LeadRecord | null> {
    const [row] = await this.db.delete(leads).where(and(eq(leads.orgId, orgId), eq(leads.id, id), openNow())).returning(cols);
    return row ? asRecord(row) : null;
  }

  async deleteMatching(orgId: string, filters: LeadFilters, viewerId: string): Promise<number> {
    const rows = await this.db.delete(leads).where(scoped(orgId, filters, viewerId)).returning({ id: leads.id });
    return rows.length;
  }

  async hold(orgId: string, id: string, userId: string): Promise<boolean> {
    const cutoff = new Date(Date.now() - LEAD_HOLD_MS);
    const [row] = await this.db
      .update(leads)
      .set({ heldBy: userId, heldAt: new Date(), emailId: null, contactedAt: null })
      .where(and(eq(leads.orgId, orgId), eq(leads.id, id), isNull(leads.contactedAt), or(isNull(leads.heldBy), lte(leads.heldAt, cutoff))))
      .returning({ id: leads.id });
    return Boolean(row);
  }

  async unlock(orgId: string, id: string): Promise<LeadRecord | null> {
    const before = await this.find(orgId, id);
    if (!before || before.state === "open" || !before.heldAt) return null;
    const same = and(
      before.heldBy ? eq(leads.heldBy, before.heldBy) : isNull(leads.heldBy),
      before.emailId ? eq(leads.emailId, before.emailId) : isNull(leads.emailId),
      isNotNull(leads.heldAt),
    );
    const [done] = await this.db
      .update(leads)
      .set({ heldBy: null, heldAt: null, emailId: null, contactedAt: null })
      .where(and(eq(leads.orgId, orgId), eq(leads.id, id), same))
      .returning({ id: leads.id });
    return done ? before : null;
  }

  async setVerified(orgId: string, id: string, userId: string | null): Promise<boolean> {
    const done = await this.db
      .update(leads)
      .set(userId ? { verifiedAt: new Date(), verifiedBy: userId } : { verifiedAt: null, verifiedBy: null })
      .where(and(eq(leads.orgId, orgId), eq(leads.id, id)))
      .returning({ id: leads.id });
    return done.length > 0;
  }

  async setStage(orgId: string, id: string, stage: LeadStage | null, opts: { onlyIfEmpty?: boolean; userId?: string | null } = {}): Promise<boolean> {
    const to = stage ?? null;
    const rows = rowsOf<{ id: string }>(
      await this.db.execute(sql`
        with prev as (
          select l.id, l.org_id, l.stage from ${leads} l
          where l.org_id = ${orgId} and l.id = ${id}${opts.onlyIfEmpty ? sql` and l.stage is null` : sql``}
          for update
        ),
        upd as (
          update ${leads} l
          set stage = ${to}::text,
              stage_at = case when ${to}::text is null then null
                              when prev.stage is distinct from ${to}::text then now()
                              else coalesce(l.stage_at, now()) end
          from prev
          where l.id = prev.id
          returning l.id, l.org_id, prev.stage as from_stage
        ),
        ins as (
          insert into ${leadStageEvents} (org_id, lead_id, user_id, from_stage, to_stage)
          select upd.org_id, upd.id, ${opts.userId ?? null}, upd.from_stage, ${to}::text from upd
          where upd.from_stage is distinct from ${to}::text
        )
        select id from upd`),
    );
    return rows.length > 0;
  }

  async setDeal(orgId: string, id: string, deal: { value: number | null; closeOn: string | null }, opts: { heldBy?: string } = {}): Promise<boolean> {
    const rows = await this.db
      .update(leads)
      .set({ dealValue: deal.value, closeOn: deal.closeOn })
      .where(and(eq(leads.orgId, orgId), eq(leads.id, id), contactedNow(), opts.heldBy ? eq(leads.heldBy, opts.heldBy) : undefined))
      .returning({ id: leads.id });
    return rows.length > 0;
  }

  async pipeline(orgId: string, wonSince: Date): Promise<Pipeline> {
    const rows = await this.db
      .select({
        stage: leads.stage,
        count: sql<number>`count(*)::int`,
        value: sql<number>`coalesce(sum(${leads.dealValue}), 0)::float8`,
        wonCount: sql<number>`count(*) filter (where ${leads.stageAt} >= ${wonSince.toISOString()}::timestamptz)::int`,
        wonValue: sql<number>`coalesce(sum(${leads.dealValue}) filter (where ${leads.stageAt} >= ${wonSince.toISOString()}::timestamptz), 0)::float8`,
      })
      .from(leads)
      .where(and(eq(leads.orgId, orgId), isNotNull(leads.stage), isNotNull(leads.stageAt)))
      .groupBy(leads.stage);
    const stages = Object.fromEntries(LEAD_STAGES.map((st) => [st, { count: 0, value: 0 }])) as Pipeline["stages"];
    let won = { count: 0, value: 0 };
    for (const r of rows) {
      if (!r.stage) continue;
      stages[r.stage] = { count: Number(r.count), value: Number(r.value) };
      if (r.stage === "won") won = { count: Number(r.wonCount), value: Number(r.wonValue) };
    }
    return { stages, won };
  }

  async markReplied(orgId: string, address: string, userId: string | null = null): Promise<{ id: string } | null> {
    const [row] = rowsOf<{ id: string }>(
      await this.db.execute(sql`
        with upd as (
          update ${leads} l
          set stage = 'replied', stage_at = now()
          where l.org_id = ${orgId} and lower(l.email) = lower(${address}) and l.stage is null
          returning l.id, l.org_id
        ),
        ins as (
          insert into ${leadStageEvents} (org_id, lead_id, user_id, from_stage, to_stage)
          select upd.org_id, upd.id, ${userId}, null, 'replied' from upd
        )
        select id from upd`),
    );
    return row ?? null;
  }

  async appendNote(orgId: string, id: string, line: string): Promise<boolean> {
    const rows = await this.db
      .update(leads)
      .set({ notes: sql`case when coalesce(${leads.notes}, '') = '' then ${line} else ${leads.notes} || chr(10) || ${line} end` })
      .where(and(eq(leads.orgId, orgId), eq(leads.id, id)))
      .returning({ id: leads.id });
    return rows.length > 0;
  }

  async cold(orgId: string, opts: { before: Date; since?: Date; limit: number; heldBy?: string }): Promise<{ total: number; fresh: number; rows: LeadRecord[] }> {
    const all = and(eq(leads.orgId, orgId), isNotNull(leads.contactedAt), lte(leads.contactedAt, opts.before), isNull(leads.stage), opts.heldBy ? eq(leads.heldBy, opts.heldBy) : undefined,
      sql`not exists (select 1 from ${leadInteractions} li where li.lead_id = "leads"."id" and li.org_id = "leads"."org_id" and li.happened_at > ${opts.before.toISOString()}::timestamptz)`);
    const listed = opts.since ? and(all, gt(leads.contactedAt, opts.since)) : all;
    const [[count], [fresh], rows] = await Promise.all([
      this.db.select({ n: sql<number>`count(*)::int` }).from(leads).where(all),
      this.db.select({ n: sql<number>`count(*)::int` }).from(leads).where(listed),
      this.db.select(cols).from(leads).where(listed).orderBy(asc(leads.contactedAt)).limit(opts.limit),
    ]);
    const now = Date.now();
    return { total: Number(count?.n ?? 0), fresh: Number(fresh?.n ?? 0), rows: rows.map((r) => asRecord(r, now)) };
  }

  async exportRows(orgId: string, filters: LeadFilters, viewerId: string, limit: number): Promise<LeadRecord[]> {
    const rows = await this.db.select(cols).from(leads).where(scoped(orgId, filters, viewerId)).orderBy(desc(leads.createdAt), desc(leads.id)).limit(limit);
    const now = Date.now();
    return rows.map((r) => asRecord(r, now));
  }
}
