import type { NotificationKind, NotificationRecord } from "@/server/repositories/contracts/notification";

/** A notice as the browser sees it: plain text only, times as ISO strings. */
export type NoticeItem = { id: string; kind: NotificationKind; title: string; body: string | null; href: string | null; read: boolean; at: string };

export const KIND_LABELS: Record<NotificationKind, string> = {
  // Only older notices have these kinds; they are never offered as a filter.
  open: "Earlier activity",
  click: "Earlier activity",
  follow_up: "Follow-ups",
  lead: "Leads",
  team: "Team",
  share: "Shared",
  system: "Updates",
};

export const KINDS = Object.keys(KIND_LABELS) as NotificationKind[];

/** The kinds offered as filters on the Notifications page. */
export const FILTER_KINDS = KINDS.filter((k) => k !== "open" && k !== "click" && k !== "system");

export function toItem(n: NotificationRecord): NoticeItem {
  return { id: n.id, kind: n.kind, title: n.title, body: n.body, href: n.href, read: n.readAt !== null, at: n.createdAt.toISOString() };
}
