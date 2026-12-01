"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { deleteNotice, markNoticeRead } from "@/app/notification-actions";
import { When } from "@/components/When";
import type { NoticeItem } from "@/lib/notifications";
import { KindIcon } from "./KindIcon";
import { useNotices } from "./NoticesContext";

/**
 * One line on the Notifications page: opens its link, can be marked read or deleted straight away.
 * The change shows at once. If the server says no, the row goes back to how it was and says why.
 */
export function NoticeRow({ n }: { n: NoticeItem }) {
  const { allRead, dropOne } = useNotices();
  const [read, showRead] = useOptimistic(n.read, (_before: boolean, next: boolean) => next);
  const [gone, showGone] = useOptimistic(false, (_before: boolean, next: true) => next);
  const [error, setError] = useState("");
  const [, startTransition] = useTransition();

  if (gone) return null;
  const isRead = read || allRead;

  const markRead = () => {
    if (isRead) return;
    setError("");
    startTransition(async () => {
      showRead(true);
      dropOne();
      try {
        await markNoticeRead(n.id);
      } catch {
        setError("Couldn't mark this as read. Try again.");
      }
    });
  };
  const remove = () => {
    setError("");
    startTransition(async () => {
      showGone(true);
      if (!isRead) dropOne();
      try {
        await deleteNotice(n.id);
      } catch {
        setError("Couldn't delete this. Try again.");
      }
    });
  };

  const body = (
    <>
      <KindIcon kind={n.kind} />
      <span className="nt-text">
        <span className="nt-title">{n.title}</span>
        {n.body && <span className="nt-body">{n.body}</span>}
        <span className="nt-when"><When at={n.at} /></span>
        {error && (
          <span className="nt-when" role="alert" style={{ color: "var(--red-ink)" }}>
            {error}
          </span>
        )}
      </span>
      {!isRead && <span className="nt-dot" aria-label="Unread" />}
    </>
  );
  return (
    <li className={`nt-row${isRead ? "" : " nt-unread"}`} data-tour="notes-row">
      {n.href ? <Link href={n.href} className="nt-item" onClick={markRead}>{body}</Link> : <div className="nt-item">{body}</div>}
      <span className="nt-acts" data-tour="notes-acts">
        {!isRead && (
          <button type="button" className="btn btn-quiet nt-act" aria-label="Mark as read" data-tip="Mark as read" onClick={markRead}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </button>
        )}
        <button type="button" className="btn btn-quiet nt-act" aria-label="Delete notification" data-tip="Delete" onClick={remove}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></svg>
        </button>
      </span>
    </li>
  );
}
