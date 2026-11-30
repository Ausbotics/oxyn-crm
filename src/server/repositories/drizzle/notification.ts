import { and, count, desc, eq, inArray, isNotNull, isNull, lt, ne, or } from "drizzle-orm";
import type { Db } from "@/db";
import { notifications } from "@/db/schema";
import { newId } from "@/lib/ids";
import type { NotificationKind, NotificationRecord, NotificationRepository } from "../contracts/notification";

const cols = {
  id: notifications.id,
  orgId: notifications.orgId,
  userId: notifications.userId,
  kind: notifications.kind,
  title: notifications.title,
  body: notifications.body,
  href: notifications.href,
  readAt: notifications.readAt,
  createdAt: notifications.createdAt,
};

const asRecord = (r: { kind: string } & Omit<NotificationRecord, "kind">): NotificationRecord => ({ ...r, kind: r.kind as NotificationKind });

export class DrizzleNotificationRepository implements NotificationRepository {
  constructor(private readonly db: Db) {}

  /** This person's notices (from this organization, plus platform notices). Old "click" notices are never shown. */
  private scope(userId: string, orgId?: string | null) {
    const shown = and(eq(notifications.userId, userId), ne(notifications.kind, "click"));
    return orgId ? and(shown, or(eq(notifications.orgId, orgId), isNull(notifications.orgId))) : shown;
  }

  async create(n: { orgId: string | null; userId: string; kind: NotificationKind; title: string; body?: string | null; href?: string | null }) {
    const [row] = await this.db
      .insert(notifications)
      .values({ id: newId(), orgId: n.orgId, userId: n.userId, kind: n.kind, title: n.title.slice(0, 200), body: n.body?.slice(0, 1000) ?? null, href: n.href ?? null })
      .returning(cols);
    return asRecord(row);
  }

  async list(userId: string, opts: { orgId?: string | null; limit: number; before?: Date; unreadOnly?: boolean }) {
    const rows = await this.db
      .select(cols)
      .from(notifications)
      .where(and(this.scope(userId, opts.orgId), opts.before ? lt(notifications.createdAt, opts.before) : undefined, opts.unreadOnly ? isNull(notifications.readAt) : undefined))
      .orderBy(desc(notifications.createdAt))
      .limit(opts.limit);
    return rows.map(asRecord);
  }

  async unreadCount(userId: string, orgId?: string | null) {
    const [{ n }] = await this.db.select({ n: count() }).from(notifications).where(and(this.scope(userId, orgId), isNull(notifications.readAt)));
    return Number(n);
  }

  async markRead(userId: string, ids: string[]) {
    if (!ids.length) return;
    await this.db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, userId), inArray(notifications.id, ids), isNull(notifications.readAt)));
  }

  async markAllRead(userId: string, orgId?: string | null) {
    await this.db.update(notifications).set({ readAt: new Date() }).where(and(this.scope(userId, orgId), isNull(notifications.readAt)));
  }

  async delete(userId: string, id: string) {
    await this.db.delete(notifications).where(and(eq(notifications.userId, userId), eq(notifications.id, id)));
  }

  async pruneOlderThan(date: Date) {
    const rows = await this.db
      .delete(notifications)
      .where(and(isNotNull(notifications.readAt), lt(notifications.createdAt, date)))
      .returning({ id: notifications.id });
    return rows.length;
  }
}
