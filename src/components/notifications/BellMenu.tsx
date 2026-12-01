"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { markAllNoticesRead, markNoticeRead } from "@/app/notification-actions";
import { When } from "@/components/When";
import type { NoticeItem } from "@/lib/notifications";
import { KindIcon } from "./KindIcon";

/** A soft two-note chime, only when the person turned sounds on in Settings. */
function chime() {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    [660, 880].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.12);
      g.gain.exponentialRampToValueAtTime(0.06, ctx.currentTime + i * 0.12 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.12 + 0.25);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + i * 0.12);
      o.stop(ctx.currentTime + i * 0.12 + 0.3);
    });
  } catch {
    /* sound is a nicety */
  }
}

export function BellMenu({ unread: startUnread, items: startItems, sounds }: { unread: number; items: NoticeItem[]; sounds: boolean }) {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(startUnread);
  const [items, setItems] = useState(startItems);
  const [pop, setPop] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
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
  // When the tab is hidden the timer is stopped too, so nothing runs in the background.
  useEffect(() => {
    let t: ReturnType<typeof setInterval> | undefined;
    const stop = () => {
      if (t !== undefined) clearInterval(t);
      t = undefined;
    };
    const start = () => {
      if (t === undefined) t = setInterval(refresh, 30_000);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refresh();
        start();
      } else {
        stop();
      }
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh]);

  // A small bounce when new things arrive.
  useEffect(() => {
    if (unread > last.current) {
      setPop(true);
      if (sounds) chime();
      const t = setTimeout(() => setPop(false), 900);
      last.current = unread;
      return () => clearTimeout(t);
    }
    last.current = unread;
  }, [unread, sounds]);

  const place = useCallback(() => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const w = Math.min(380, window.innerWidth - 24);
    const wide = window.innerWidth > 960;
    const left = wide ? Math.min(r.right + 10, window.innerWidth - w - 12) : Math.max(12, Math.min(r.left, window.innerWidth - w - 12));
    const top = wide ? Math.max(12, Math.min(r.top, window.innerHeight - 440)) : r.bottom + 8;
    setPos({ top, left });
  }, []);

  useEffect(() => {
    if (!open) return;
    place();
    refresh();
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !btn.current?.contains(t)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btn.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("resize", place);
    };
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
            <p role="alert" className="nt-when" style={{ margin: 0, padding: "0 18px 8px", color: "var(--red-ink)" }}>
              {err}
            </p>
          )}
          {items.length === 0 ? (
            <p className="nt-empty">You&apos;re all caught up. We&apos;ll tell you here when something happens.</p>
          ) : (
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
                      <Link href={n.href} className="nt-item" onClick={() => readOne(n)}>{inner}</Link>
                    ) : (
                      <button type="button" className="nt-item" onClick={() => readOne(n)}>{inner}</button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <Link href="/notifications" className="nt-all" onClick={() => setOpen(false)}>See all</Link>
        </div>
      )}
    </div>
  );
}
