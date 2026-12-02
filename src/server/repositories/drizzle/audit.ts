import { desc, eq } from "drizzle-orm";
import type { Db } from "@/db";
import { auditLogs, organizations, users } from "@/db/schema";
import type {
  AuditEntry,
  AuditRepository,
} from "../contracts/core";

export class DrizzleAuditRepository implements AuditRepository {
  constructor(private readonly db: Db) {}

  async record(entry: { orgId: string | null; actorId: string | null; action: string; targetType?: string; targetId?: string; meta?: Record<string, unknown> }) {
    await this.db.insert(auditLogs).values({
      orgId: entry.orgId,
      actorId: entry.actorId,
      action: entry.action,
      targetType: entry.targetType ?? null,
      targetId: entry.targetId ?? null,
      meta: entry.meta ?? null,
    });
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
      // Only an explicit null means "the whole platform" (the super admin's console). An empty id must never widen to every organization.
      .where(orgId === null ? undefined : eq(auditLogs.orgId, orgId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(opts.limit)
      .offset(opts.offset ?? 0);
  }
}
