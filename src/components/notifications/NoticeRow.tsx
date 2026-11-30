"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { deleteNotice, markNoticeRead } from "@/app/notification-actions";
import { When } from "@/components/When";
import type { NoticeItem } from "@/lib/notifications";
import { KindIcon } from "./KindIcon";

/** One line on the Notifications page: opens its link, can be marked read or deleted straight away. */
export function NoticeRow({ n }: { n: NoticeItem }) {
  const [read, setRead] = useState(n.read);
  const [gone, setGone] = useState(false);
  const [, start] = useTransition();
  if (gone) return null;

  const markRead = () => {
    if (read) return;
    setRead(true);
    start(() => markNoticeRead(n.id));
  };
  const body = (
    <>
      <KindIcon kind={n.kind} />
      <span className="nt-text">
        <span className="nt-title">{n.title}</span>
        {n.body && <span className="nt-body">{n.body}</span>}
        <span className="nt-when"><When at={n.at} /></span>
      </span>
      {!read && <span className="nt-dot" aria-label="Unread" />}
    </>
  );
  return (
    <li className={`nt-row${read ? "" : " nt-unread"}`} data-tour="notes-row">
      {n.href ? <Link href={n.href} className="nt-item" onClick={markRead}>{body}</Link> : <div className="nt-item">{body}</div>}
      <span className="nt-acts" data-tour="notes-acts">
        {!read && (
          <button type="button" className="btn btn-quiet nt-act" aria-label="Mark as read" data-tip="Mark as read" onClick={markRead}>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </button>
        )}
        <button
          type="button"
          className="btn btn-quiet nt-act"
          aria-label="Delete notification"
          data-tip="Delete"
          onClick={() => {
            setGone(true);
            start(() => deleteNotice(n.id));
          }}
        >
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></svg>
        </button>
      </span>
    </li>
  );
}
