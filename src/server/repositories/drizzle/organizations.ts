import { and, count, desc, eq, ilike, inArray, isNotNull, notLike, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { emails, leads, members, organizations, users } from "@/db/schema";
import type {
  OrganizationRecord,
  OrganizationRepository,
  OrganizationRunState,
  OrganizationSummary,
} from "../contracts/core";
import { authId } from "./core-shared";
import { canSeal, open, seal, sealNullable, SEALED_PREFIX } from "@/server/crypto/secret-box";

const orgCols = {
  id: organizations.id,
  name: organizations.name,
  slug: organizations.slug,
  logo: organizations.logo,
  createdAt: organizations.createdAt,
  slackWebhookUrl: organizations.slackWebhookUrl,
  timezone: organizations.timezone,
  suspendedAt: organizations.suspendedAt,
  trialEndsAt: organizations.trialEndsAt,
};

function readable<T extends { slackWebhookUrl: string | null }>(row: T): T {
  return { ...row, slackWebhookUrl: open(row.slackWebhookUrl) };
}

const LEGACY_BATCH = 500;

export async function encryptLegacySlackLinks(db: Db): Promise<number> {
  if (!canSeal()) return 0;
  let done = 0;
  for (const table of [organizations, members] as const) {
    const col = table.slackWebhookUrl;
    const rows = await db
      .select({ id: table.id, url: col })
      .from(table)
      .where(and(isNotNull(col), notLike(col, `${SEALED_PREFIX}%`)))
      .limit(LEGACY_BATCH);
    for (const r of rows) {
      if (!r.url) continue;
      const changed = await db
        .update(table)
        .set({ slackWebhookUrl: seal(r.url) })
        .where(and(eq(table.id, r.id), eq(col, r.url)))
        .returning({ id: table.id });
      done += changed.length;
    }
  }
  return done;
}

export class DrizzleOrganizationRepository implements OrganizationRepository {
  constructor(private readonly db: Db) {}

  async create(input: { name: string; slug: string; timezone?: string; ownerId: string }): Promise<OrganizationRecord> {
    return this.db.transaction(async (tx) => {
      const [org] = await tx
        .insert(organizations)
        .values({ id: authId(), name: input.name, slug: input.slug, ...(input.timezone ? { timezone: input.timezone } : {}) })
        .returning(orgCols);
      await tx.insert(members).values({ id: authId(), organizationId: org.id, userId: input.ownerId, role: "owner" });
      return readable(org);
    });
  }

  async findById(id: string): Promise<OrganizationRecord | null> {
    const [row] = await this.db.select(orgCols).from(organizations).where(eq(organizations.id, id)).limit(1);
    return row ? readable(row) : null;
  }

  async findBySlug(slug: string): Promise<OrganizationRecord | null> {
    const [row] = await this.db.select(orgCols).from(organizations).where(eq(organizations.slug, slug)).limit(1);
    return row ? readable(row) : null;
  }

  async slugTaken(slug: string): Promise<boolean> {
    return Boolean(await this.findBySlug(slug));
  }

  async update(id: string, patch: Partial<Pick<OrganizationRecord, "name" | "slug" | "logo" | "slackWebhookUrl" | "timezone">>) {
    if (!Object.keys(patch).length) return;
    const stored = "slackWebhookUrl" in patch ? { ...patch, slackWebhookUrl: sealNullable(patch.slackWebhookUrl) } : patch;
    await this.db.update(organizations).set(stored).where(eq(organizations.id, id));
  }

  async encryptLegacySlackLinks(): Promise<number> {
    return encryptLegacySlackLinks(this.db);
  }

  async setSuspended(id: string, suspended: boolean) {
    await this.db.update(organizations).set({ suspendedAt: suspended ? new Date() : null }).where(eq(organizations.id, id));
  }

  async delete(id: string) {
    await this.db.delete(organizations).where(eq(organizations.id, id));
  }

  async listWithSlack(): Promise<OrganizationRecord[]> {
    const rows = await this.db.select(orgCols).from(organizations).where(sql`${organizations.slackWebhookUrl} is not null and ${organizations.suspendedAt} is null`);
    return rows.map(readable);
  }

  async listByIds(ids: string[]): Promise<OrganizationRunState[]> {
    if (ids.length === 0) return [];
    const rows = await this.db
      .select({ ...orgCols, lastMorningPostOn: organizations.lastMorningPostOn, lastWeeklySummaryWeek: organizations.lastWeeklySummaryWeek })
      .from(organizations)
      .where(inArray(organizations.id, ids));
    return rows.map(readable);
  }

  async claimMorningPost(id: string, day: string): Promise<boolean> {
    const rows = await this.db
      .update(organizations)
      .set({ lastMorningPostOn: day })
      .where(sql`${organizations.id} = ${id} and ${organizations.lastMorningPostOn} is distinct from ${day}`)
      .returning({ id: organizations.id });
    return rows.length > 0;
  }

  async claimWeeklySummary(id: string, week: string): Promise<boolean> {
    const rows = await this.db
      .update(organizations)
      .set({ lastWeeklySummaryWeek: week })
      .where(sql`${organizations.id} = ${id} and ${organizations.lastWeeklySummaryWeek} is distinct from ${week}`)
      .returning({ id: organizations.id });
    return rows.length > 0;
  }

  async listAll(opts: { search?: string; limit: number; offset: number }): Promise<{ rows: OrganizationSummary[]; total: number }> {
    const q = opts.search?.trim();
    const where = q ? or(ilike(organizations.name, `%${q}%`), ilike(organizations.slug, `%${q}%`)) : undefined;
    const memberCount = sql<number>`(select count(*)::int from ${members} where ${members.organizationId} = "organizations"."id")`;
    const emailCount = sql<number>`(select count(*)::int from ${emails} where ${emails.orgId} = "organizations"."id")`;
    const leadCount = sql<number>`(select count(*)::int from ${leads} where ${leads.orgId} = "organizations"."id")`;
    const ownerEmail = sql<string | null>`(select u.email from ${members} m join ${users} u on u.id = m.user_id where m.organization_id = "organizations"."id" and m.role = 'owner' order by m.created_at limit 1)`;
    const [rows, [{ total }]] = await Promise.all([
      this.db
        .select({ ...orgCols, memberCount, emailCount, leadCount, ownerEmail })
        .from(organizations)
        .where(where)
        .orderBy(desc(organizations.createdAt))
        .limit(opts.limit)
        .offset(opts.offset),
      this.db.select({ total: count() }).from(organizations).where(where),
    ]);
    return {
      rows: rows.map((r) => ({ ...readable(r), memberCount: Number(r.memberCount), emailCount: Number(r.emailCount), leadCount: Number(r.leadCount) })),
      total: Number(total),
    };
  }

  async platformTotals() {
    const [row] = await this.db
      .select({
        organizations: sql<number>`(select count(*)::int from ${organizations})`,
        users: sql<number>`(select count(*)::int from ${users})`,
        emails: sql<number>`(select count(*)::int from ${emails} where ${emails.sentAt} is not null)`,
        leads: sql<number>`(select count(*)::int from ${leads})`,
        leadsContacted: sql<number>`(select count(*)::int from ${leads} where ${leads.contactedAt} is not null)`,
      })
      .from(sql`(select 1) as one`);
    return {
      organizations: Number(row.organizations),
      users: Number(row.users),
      emails: Number(row.emails),
      leads: Number(row.leads),
      leadsContacted: Number(row.leadsContacted),
    };
  }
}
