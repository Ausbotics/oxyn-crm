/**
 * Notification storage contract. See contracts/core.ts for the rules every repository follows.
 * Notices belong to one person; orgId says which organization they came from (null = platform).
 */
/**
 * "open" and "click" are only on older notices; new ones are never made. "click" notices are left
 * out of every list and count (the app no longer shows anything about clicks).
 */
export type NotificationKind = "open" | "click" | "follow_up" | "lead" | "team" | "share" | "system";

export type NotificationRecord = {
  id: string;
  orgId: string | null;
  userId: string;
  kind: NotificationKind;
  title: string;
  body: string | null;
  href: string | null;
  readAt: Date | null;
  createdAt: Date;
};

export interface NotificationRepository {
  create(n: { orgId: string | null; userId: string; kind: NotificationKind; title: string; body?: string | null; href?: string | null }): Promise<NotificationRecord>;
  /** Newest first. `orgId` limits it to notices from that organization (plus platform notices). */
  list(userId: string, opts: { orgId?: string | null; limit: number; before?: Date; unreadOnly?: boolean }): Promise<NotificationRecord[]>;
  unreadCount(userId: string, orgId?: string | null): Promise<number>;
  markRead(userId: string, ids: string[]): Promise<void>;
  markAllRead(userId: string, orgId?: string | null): Promise<void>;
  delete(userId: string, id: string): Promise<void>;
  /** Housekeeping: drop read notices older than this. */
  pruneOlderThan(date: Date): Promise<number>;
}
