import type { NotificationKind, NotificationRecord } from "@/server/repositories/contracts/notification";

export type NoticeItem = { id: string; kind: NotificationKind; title: string; body: string | null; href: string | null; read: boolean; at: string };

export const KIND_LABELS: Record<NotificationKind, string> = {
  follow_up: "Follow-ups",
  lead: "Leads",
  team: "Team",
  share: "Shared",
  system: "Updates",
};

export const KINDS = Object.keys(KIND_LABELS) as NotificationKind[];

export const FILTER_KINDS = KINDS.filter((k) => k !== "system");

export function toItem(n: NotificationRecord): NoticeItem {
  return { id: n.id, kind: n.kind, title: n.title, body: n.body, href: n.href, read: n.readAt !== null, at: n.createdAt.toISOString() };
}
