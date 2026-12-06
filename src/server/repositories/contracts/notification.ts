export type NotificationKind = "follow_up" | "lead" | "team" | "share" | "system";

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
  list(userId: string, opts: { orgId?: string | null; limit: number; before?: Date; unreadOnly?: boolean }): Promise<NotificationRecord[]>;
  unreadCount(userId: string, orgId?: string | null): Promise<number>;
  markRead(userId: string, ids: string[]): Promise<void>;
  markAllRead(userId: string, orgId?: string | null): Promise<void>;
  delete(userId: string, id: string): Promise<void>;
  pruneOlderThan(date: Date): Promise<number>;
}
