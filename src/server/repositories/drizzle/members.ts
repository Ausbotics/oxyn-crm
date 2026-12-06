import { and, asc, count, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { members, organizations, users, type OrgRole } from "@/db/schema";
import type {
  MemberRecord,
  MembershipRecord,
  MemberRepository,
} from "../contracts/core";
import { asRole } from "./core-shared";
import { open, sealNullable } from "@/server/crypto/secret-box";

const memberCols = {
  memberId: members.id,
  userId: users.id,
  orgId: members.organizationId,
  name: users.name,
  email: users.email,
  role: members.role,
  active: sql<boolean>`(${users.active} and ${members.pausedAt} is null)`,
  paused: sql<boolean>`(${members.pausedAt} is not null)`,
  joinedAt: members.createdAt,
};

export class DrizzleMemberRepository implements MemberRepository {
  constructor(private readonly db: Db) {}

  private base(orgId: string, activeOnly: boolean) {
    const where = activeOnly
      ? and(eq(members.organizationId, orgId), eq(users.active, true), isNull(members.pausedAt))
      : eq(members.organizationId, orgId);
    return this.db
      .select(memberCols)
      .from(members)
      .innerJoin(users, eq(users.id, members.userId))
      .where(where)
      .orderBy(sql`case ${members.role} when 'owner' then 0 when 'admin' then 1 else 2 end`, asc(users.name));
  }

  async list(orgId: string): Promise<MemberRecord[]> {
    return (await this.base(orgId, false)).map((r) => ({ ...r, role: asRole(r.role) }));
  }

  async listActive(orgId: string): Promise<MemberRecord[]> {
    return (await this.base(orgId, true)).map((r) => ({ ...r, role: asRole(r.role) }));
  }

  async find(orgId: string, userId: string): Promise<MemberRecord | null> {
    const [row] = await this.db
      .select(memberCols)
      .from(members)
      .innerJoin(users, eq(users.id, members.userId))
      .where(and(eq(members.organizationId, orgId), eq(members.userId, userId)))
      .limit(1);
    return row ? { ...row, role: asRole(row.role) } : null;
  }

  async setRole(orgId: string, userId: string, role: OrgRole) {
    await this.db.update(members).set({ role }).where(and(eq(members.organizationId, orgId), eq(members.userId, userId)));
  }

  async remove(orgId: string, userId: string) {
    await this.db.delete(members).where(and(eq(members.organizationId, orgId), eq(members.userId, userId)));
  }

  async countOwners(orgId: string): Promise<number> {
    const [{ n }] = await this.db
      .select({ n: count() })
      .from(members)
      .where(and(eq(members.organizationId, orgId), eq(members.role, "owner")));
    return Number(n);
  }
  async setPaused(orgId: string, userId: string, paused: boolean) {
    await this.db
      .update(members)
      .set({ pausedAt: paused ? new Date() : null })
      .where(and(eq(members.organizationId, orgId), eq(members.userId, userId)));
  }

  async listForUser(userId: string): Promise<MembershipRecord[]> {
    const rows = await this.db
      .select({
        orgId: organizations.id,
        name: organizations.name,
        slug: organizations.slug,
        role: members.role,
        suspendedAt: organizations.suspendedAt,
        pausedAt: members.pausedAt,
        joinedAt: members.createdAt,
      })
      .from(members)
      .innerJoin(organizations, eq(organizations.id, members.organizationId))
      .where(eq(members.userId, userId))
      .orderBy(asc(members.createdAt));
    return rows.map((r) => ({
      orgId: r.orgId,
      name: r.name,
      slug: r.slug,
      role: asRole(r.role),
      suspended: Boolean(r.suspendedAt),
      paused: Boolean(r.pausedAt),
      joinedAt: r.joinedAt,
    }));
  }

  async getSlackLink(orgId: string, userId: string): Promise<string | null> {
    const [row] = await this.db.select({ url: members.slackWebhookUrl }).from(members).where(and(eq(members.organizationId, orgId), eq(members.userId, userId))).limit(1);
    return open(row?.url);
  }

  async setSlackLink(orgId: string, userId: string, url: string | null) {
    await this.db.update(members).set({ slackWebhookUrl: sealNullable(url) }).where(and(eq(members.organizationId, orgId), eq(members.userId, userId)));
  }

  async listSlackLinks(orgId: string) {
    const rows = await this.db
      .select({ userId: users.id, name: users.name, role: members.role, url: members.slackWebhookUrl, lastPersonalSlackOn: members.lastPersonalSlackOn })
      .from(members)
      .innerJoin(users, eq(users.id, members.userId))
      .where(and(eq(members.organizationId, orgId), eq(users.active, true), isNull(members.pausedAt), isNotNull(members.slackWebhookUrl)));
    return rows.flatMap((r) => {
      const url = open(r.url);
      return url ? [{ userId: r.userId, name: r.name, role: asRole(r.role), url, lastPersonalSlackOn: r.lastPersonalSlackOn }] : [];
    });
  }

  async claimPersonalSlack(orgId: string, userId: string, day: string): Promise<boolean> {
    const rows = await this.db
      .update(members)
      .set({ lastPersonalSlackOn: day })
      .where(and(eq(members.organizationId, orgId), eq(members.userId, userId), sql`${members.lastPersonalSlackOn} is distinct from ${day}`))
      .returning({ id: members.id });
    return rows.length > 0;
  }

  async orgIdsWithSlackLinks(): Promise<string[]> {
    const rows = await this.db.selectDistinct({ id: members.organizationId }).from(members).where(isNotNull(members.slackWebhookUrl)).limit(10_000);
    return rows.map((r) => r.id);
  }
}
