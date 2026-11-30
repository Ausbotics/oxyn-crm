import { and, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { emails, leads, members, organizations, users } from "@/db/schema";
import type {
  OrganizationRecord,
  OrganizationRepository,
  OrganizationSummary,
} from "../contracts/core";
import { authId } from "./core-shared";

const orgCols = {
  id: organizations.id,
  name: organizations.name,
  slug: organizations.slug,
  logo: organizations.logo,
  createdAt: organizations.createdAt,
  slackWebhookUrl: organizations.slackWebhookUrl,
  timezone: organizations.timezone,
  suspendedAt: organizations.suspendedAt,
};

export class DrizzleOrganizationRepository implements OrganizationRepository {
  constructor(private readonly db: Db) {}

  async create(input: { name: string; slug: string; timezone?: string; ownerId: string }): Promise<OrganizationRecord> {
    return this.db.transaction(async (tx) => {
      const [org] = await tx
        .insert(organizations)
        .values({ id: authId(), name: input.name, slug: input.slug, ...(input.timezone ? { timezone: input.timezone } : {}) })
        .returning(orgCols);
      await tx.insert(members).values({ id: authId(), organizationId: org.id, userId: input.ownerId, role: "owner" });
      return org;
    });
  }

  async findById(id: string): Promise<OrganizationRecord | null> {
    const [row] = await this.db.select(orgCols).from(organizations).where(eq(organizations.id, id)).limit(1);
    return row ?? null;
  }

  async findBySlug(slug: string): Promise<OrganizationRecord | null> {
    const [row] = await this.db.select(orgCols).from(organizations).where(eq(organizations.slug, slug)).limit(1);
    return row ?? null;
  }

  async slugTaken(slug: string): Promise<boolean> {
    return Boolean(await this.findBySlug(slug));
  }

  async update(id: string, patch: Partial<Pick<OrganizationRecord, "name" | "slug" | "logo" | "slackWebhookUrl" | "timezone">>) {
    if (Object.keys(patch).length) await this.db.update(organizations).set(patch).where(eq(organizations.id, id));
  }

  async setSuspended(id: string, suspended: boolean) {
    await this.db.update(organizations).set({ suspendedAt: suspended ? new Date() : null }).where(eq(organizations.id, id));
  }

  async delete(id: string) {
    // Leads point at emails, emails at people; the organization's cascade removes both lists.
    await this.db.delete(organizations).where(eq(organizations.id, id));
  }

  async listWithSlack(): Promise<OrganizationRecord[]> {
    return this.db.select(orgCols).from(organizations).where(sql`${organizations.slackWebhookUrl} is not null and ${organizations.suspendedAt} is null`);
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
      rows: rows.map((r) => ({ ...r, memberCount: Number(r.memberCount), emailCount: Number(r.emailCount), leadCount: Number(r.leadCount) })),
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
