"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { markAllNoticesRead, markNoticeRead } from "@/app/notification-actions";
import { useDismiss } from "@/lib/client/useDismiss";
import { playSound } from "@/lib/client/sounds";
import { useVisiblePolling } from "@/lib/client/useVisiblePolling";
import type { NoticeItem } from "@/lib/notifications";
import { panelPosition, type PanelPos } from "./bell-place";
import { NoticeList } from "./NoticeList";

export function BellMenu({ unread: startUnread, items: startItems, sounds }: { unread: number; items: NoticeItem[]; sounds: boolean }) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(startUnread);
  const [items, setItems] = useState(startItems);
  const [pop, setPop] = useState(false);
  const [pos, setPos] = useState<PanelPos | null>(null);
  const [err, setErr] = useState("");
  const [, start] = useTransition();
  const btn = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const last = useRef(startUnread);
  // How many changes are being saved right now, and when the last one finished.
  const saving = useRef(0);
  const settled = useRef(0);

  const refresh = useCallback(async () => {
    const began = Date.now();
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { unread: number; items: NoticeItem[] };
      // A reply that might be from before a change was saved would bring the old state back, so skip it.
      // The next check (or the one after the save) shows the saved state.
      if (saving.current > 0 || began < settled.current) return;
      setUnread(data.unread);
      setItems(data.items);
    } catch {
      /* offline: try again next time */
    }
  }, []);

  // Shows a change straight away, saves it on the server, and on failure reloads the real state and says why.
  const save = (change: () => void, call: () => Promise<void>) => {
    setErr("");
    saving.current += 1;
    change();
    start(async () => {
      try {
        await call();
      } catch {
        setErr("Couldn't save that. Try again.");
      } finally {
        saving.current -= 1;
        settled.current = Date.now();
        refresh();
      }
    });
  };

  // Check every 30 seconds while this tab is showing, and straight away when you come back to it.
  useVisiblePolling(refresh, 30_000);

  // A small bounce when new things arrive.
  useEffect(() => {
    if (unread > last.current) {
      setPop(true);
      if (sounds) playSound("notify");
      const t = setTimeout(() => setPop(false), 900);
      last.current = unread;
      return () => clearTimeout(t);
    }
    last.current = unread;
  }, [unread, sounds]);

  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect();
    if (r) setPos(panelPosition(r, window.innerWidth, window.innerHeight));
  }, []);

  useDismiss(open, {
    inside: (t) => Boolean(panel.current?.contains(t) || btn.current?.contains(t)),
    onDismiss: () => setOpen(false),
    onEscape: () => btn.current?.focus(),
  });

  useEffect(() => {
    if (!open) return;
    place();
    refresh();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [open, place, refresh]);

  const readOne = (n: NoticeItem) => {
    if (!n.read) {
      save(
        () => {
          setItems((l) => l.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
          setUnread((c) => Math.max(0, c - 1));
        },
        () => markNoticeRead(n.id),
      );
    }
    setOpen(false);
  };
  const readAll = () => {
    save(
      () => {
        setItems((l) => l.map((x) => ({ ...x, read: true })));
        setUnread(0);
      },
      () => markAllNoticesRead(),
    );
  };

  const label = unread > 0 ? `Notifications, ${unread} unread` : "Notifications";
  return (
    <div className="nt-wrap">
      <button
        ref={btn}
        type="button"
        className={`btn btn-quiet nt-bell${pop ? " nt-pop" : ""}`}
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="dialog"
        data-tip="Notifications"
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 17.5V11a6 6 0 0 1 12 0v6.5l1.5 1.5h-15z" />
          <path d="M10 21.5h4" />
        </svg>
        {unread > 0 && <span className="nt-badge" key={unread}>{unread > 99 ? "99+" : unread}</span>}
      </button>
      {open && pos && (
        <div ref={panel} className="nt-panel" role="dialog" aria-label="Notifications" style={{ top: pos.top, left: pos.left }}>
          <div className="nt-head">
            <b>Notifications</b>
            <button type="button" className="nt-link" onClick={readAll} disabled={unread === 0}>
              Mark all as read
            </button>
          </div>
          {err && (
            <p role="alert" className="nt-when nt-err">
              {err}
            </p>
          )}
          <NoticeList items={items} onRead={readOne} />
          <Link href="/notifications" className="nt-all" onClick={() => setOpen(false)}>See all</Link>
        </div>
      )}
    </div>
  );
}
