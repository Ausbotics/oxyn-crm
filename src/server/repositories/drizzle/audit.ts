import { and, desc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { auditLogs, organizations, users } from "@/db/schema";
import { requestMeta } from "@/lib/request";
import type {
  AuditEntry,
  AuditRepository,
} from "../contracts/core";

export class DrizzleAuditRepository implements AuditRepository {
  constructor(private readonly db: Db) {}

  async record(entry: { orgId: string | null; actorId: string | null; action: string; targetType?: string; targetId?: string; meta?: Record<string, unknown> }) {
    const { ip, userAgent } = await requestMeta();
    await this.db.insert(auditLogs).values({
      ip,
      userAgent,
      orgId: entry.orgId,
      actorId: entry.actorId,
      action: entry.action,
      targetType: entry.targetType ?? null,
      targetId: entry.targetId ?? null,
      meta: entry.meta ?? null,
    });
  }

  async forgetPerson(userId: string): Promise<void> {
    await this.db
      .update(auditLogs)
      .set({ meta: sql`${auditLogs.meta} - 'name' - 'email' - 'before'` })
      .where(and(eq(auditLogs.targetType, "user"), eq(auditLogs.targetId, userId)));
    await this.db.update(auditLogs).set({ ip: null, userAgent: null }).where(eq(auditLogs.actorId, userId));
  }

  async list(orgId: string | null, opts: { limit: number; offset?: number }): Promise<AuditEntry[]> {
    return this.db
      .select({
        id: auditLogs.id,
        orgId: auditLogs.orgId,
        orgName: organizations.name,
        actorId: auditLogs.actorId,
        actorName: users.name,
        action: auditLogs.action,
        targetType: auditLogs.targetType,
        targetId: auditLogs.targetId,
        meta: auditLogs.meta,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(users.id, auditLogs.actorId))
      .leftJoin(organizations, eq(organizations.id, auditLogs.orgId))
      .where(orgId === null ? undefined : eq(auditLogs.orgId, orgId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(opts.limit)
      .offset(opts.offset ?? 0);
  }
}
