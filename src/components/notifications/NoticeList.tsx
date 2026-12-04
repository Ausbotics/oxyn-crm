"use client";

import Link from "next/link";
import { When } from "@/components/When";
import type { NoticeItem } from "@/lib/notifications";
import { KindIcon } from "./KindIcon";

/** The notices in the bell's panel (or the "all caught up" line). */
export function NoticeList({ items, onRead }: { items: NoticeItem[]; onRead: (n: NoticeItem) => void }) {
  if (items.length === 0) {
    return <p className="nt-empty">You&apos;re all caught up. We&apos;ll tell you here when something happens.</p>;
  }
  return (
    <ul className="nt-list">
      {items.map((n) => {
        const inner = (
          <>
            <KindIcon kind={n.kind} />
            <span className="nt-text">
              <span className="nt-title">{n.title}</span>
              {n.body && <span className="nt-body">{n.body}</span>}
              <span className="nt-when"><When at={n.at} /></span>
            </span>
            {!n.read && <span className="nt-dot" aria-label="Unread" />}
          </>
        );
        return (
          <li key={n.id} className={n.read ? "" : "nt-unread"}>
            {n.href ? (
              <Link href={n.href} className="nt-item" onClick={() => onRead(n)}>{inner}</Link>
            ) : (
              <button type="button" className="nt-item" onClick={() => onRead(n)}>{inner}</button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
