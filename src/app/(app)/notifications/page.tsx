import Link from "next/link";
import { markAllNoticesRead } from "@/app/notification-actions";
import { NoticeRow } from "@/components/notifications/NoticeRow";
import { SubmitButton } from "@/components/SubmitButton";
import { Empty, PageHead } from "@/components/ui";
import { NotificationsGuide } from "@/components/tour/PageGuides";
import { requireUser } from "@/lib/auth";
import { seenGuide } from "@/lib/tours/seen";
import { FILTER_KINDS, KIND_LABELS, KINDS, toItem } from "@/lib/notifications";
import type { NotificationKind } from "@/server/repositories/contracts/notification";
import { getRepositories } from "@/server/repositories";

type SP = Promise<Record<string, string | string[] | undefined>>;
const PAGE = 20;

export default async function NotificationsPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);
  const kind = KINDS.find((k) => k === one(sp.kind)) as NotificationKind | undefined;
  const unreadOnly = one(sp.filter) === "unread";
  const show = Math.min(500, Math.max(PAGE, Number(one(sp.show)) || PAGE));

  const { notifications } = await getRepositories();
  // The kind filter happens here, so ask for a generous batch and cut it down.
  const rows = await notifications.list(me.id, { orgId: me.orgId, limit: kind ? 500 : show + 1, unreadOnly });
  const filtered = kind ? rows.filter((r) => r.kind === kind) : rows;
  const items = filtered.slice(0, show).map(toItem);
  const more = filtered.length > show;
  const unread = await notifications.unreadCount(me.id, me.orgId);
  const guideSeen = await seenGuide(me.id, "notifications");

  const href = (p: { kind?: string; filter?: string; show?: number }) => {
    const q = new URLSearchParams();
    if (p.kind) q.set("kind", p.kind);
    if (p.filter) q.set("filter", p.filter);
    if (p.show) q.set("show", String(p.show));
    const s = q.toString();
    return s ? `/notifications?${s}` : "/notifications";
  };
  const chip = (label: string, to: string, on: boolean, count?: number) => (
    <Link key={label} href={to} className="nt-chip" aria-current={on ? "page" : undefined}>
      {label}{count ? <span className="nt-chip-n">{count}</span> : null}
    </Link>
  );

  return (
    <>
      <PageHead title="Notifications" sub="Follow-up reminders, lead news and news from your team.">
        <NotificationsGuide seen={guideSeen} hasAny={items.length > 0} />
        {unread > 0 && (
          <form action={markAllNoticesRead} data-tour="notes-markall">
            <SubmitButton className="btn" pendingText="Marking…">Mark all as read</SubmitButton>
          </form>
        )}
      </PageHead>

      <nav className="nt-chips" aria-label="Filter notifications" data-tour="notes-filters">
        {chip("All", "/notifications", !kind && !unreadOnly)}
        {chip("Unread", href({ filter: "unread" }), unreadOnly && !kind, unread)}
        {FILTER_KINDS.map((k) => chip(KIND_LABELS[k], href({ kind: k, filter: unreadOnly ? "unread" : undefined }), kind === k))}
      </nav>

      <section className="card nt-page" data-tour="notes-list">
        {items.length === 0 ? (
          <Empty title={unreadOnly ? "Nothing new" : "No notifications yet"} small>
            {unreadOnly || kind ? "Nothing matches this filter right now." : "When a follow-up is due, or something happens on your team, you'll see it here."}
          </Empty>
        ) : (
          <ul className="nt-full">
            {items.map((n) => <NoticeRow key={n.id} n={n} />)}
          </ul>
        )}
        {more && (
          <div className="nt-more">
            <Link className="btn" href={href({ kind, filter: unreadOnly ? "unread" : undefined, show: show + PAGE })}>Show older</Link>
          </div>
        )}
      </section>
    </>
  );
}
