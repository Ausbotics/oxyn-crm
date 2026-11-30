import { count, desc, eq, ilike, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { authSessions, members, users, type PlatformRole } from "@/db/schema";
import type { PlatformUserRepository } from "../contracts/core";
import { userCols } from "./users";

/** Platform console storage for people: listing everyone, banning, roles, deleting. */
export class DrizzlePlatformUserRepository implements PlatformUserRepository {
  constructor(private readonly db: Db) {}

  async listAll(opts: { search?: string; limit: number; offset: number }) {
    const q = opts.search?.trim();
    const where = q ? or(ilike(users.email, `%${q}%`), ilike(users.name, `%${q}%`)) : undefined;
    const orgCount = sql<number>`(select count(*)::int from ${members} where ${members.userId} = "users"."id")`;
    const [rows, [{ total }]] = await Promise.all([
      this.db
        .select({ ...userCols, orgCount, banned: users.banned })
        .from(users)
        .where(where)
        .orderBy(desc(users.createdAt))
        .limit(opts.limit)
        .offset(opts.offset),
      this.db.select({ total: count() }).from(users).where(where),
    ]);
    return { rows: rows.map((r) => ({ ...r, orgCount: Number(r.orgCount), banned: Boolean(r.banned) })), total: Number(total) };
  }

  async deleteForever(id: string): Promise<void> {
    // Their emails go first (any old link, click and open records go with each email), then the person. One statement.
    await this.db.execute(sql`WITH gone AS (DELETE FROM emails WHERE owner_id = ${id}) DELETE FROM users WHERE id = ${id}`);
  }

  async revokeSessions(id: string): Promise<void> {
    await this.db.delete(authSessions).where(eq(authSessions.userId, id));
  }

  async setBanned(id: string, banned: boolean, reason?: string | null): Promise<void> {
    await this.db
      .update(users)
      .set({ banned, banReason: banned ? (reason ?? null) : null, banExpires: null, updatedAt: new Date() })
      .where(eq(users.id, id));
  }

  async setPlatformRole(id: string, role: PlatformRole): Promise<void> {
    await this.db.update(users).set({ role, updatedAt: new Date() }).where(eq(users.id, id));
  }

  async makeSuperAdmin(id: string): Promise<void> {
    await this.db
      .update(users)
      .set({ role: "superadmin", active: true, banned: false, emailVerified: true, onboardedAt: sql`coalesce(${users.onboardedAt}, now())` })
      .where(eq(users.id, id));
  }
}
