"use client";

import { useEffect, useRef, useState } from "react";
import { getShareState } from "@/app/share-actions";
import type { ShareKind } from "@/domain/types";
import type { ShareState } from "@/server/services/share.service";
import { ShareLinkPanel } from "./ShareLinkPanel";
import { ShareTeammatePanel } from "./ShareTeammatePanel";
import type { ShareOps } from "./share-ops";
import "../share.css";

type Loaded = { state: ShareState; base: string };
const WHAT: Record<ShareKind, string> = { email: "these results", report: "this report", leaderboard: "the leaderboard", lead: "this lead" };

/**
 * One "Share" button for anything shareable: an email's results, a report, the leaderboard, a lead.
 * Opens a small panel: copy a public read-only link (with an expiry), or share with a teammate (they get a notice).
 */
export function ShareMenu({ kind, targetId, label = "Share" }: { kind: ShareKind; targetId?: string | null; label?: string }) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | "link" | "mate" | "stop">(null);
  const root = useRef<HTMLDivElement>(null);

  const load = () =>
    getShareState(kind, targetId)
      .then((r) => {
        if (r.ok) setData({ state: r.state, base: r.base });
        else setError(r.message);
      })
      .catch(() => setError("Couldn't load sharing options. Try again."));

  useEffect(() => {
    if (!open) return;
    setError(null);
    setNote(null);
    void load();
    const onDown = (e: MouseEvent) => {
      if (root.current && !root.current.contains(e.target as Node) && !(e.target as Element).closest?.(".driver-popover")) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const ops: ShareOps = { kind, targetId, busy, setBusy, setError, setNote, reload: load };

  return (
    <div className="shm" ref={root}>
      <button type="button" className="btn btn-sm" aria-haspopup="dialog" aria-expanded={open} data-tip={`Share ${WHAT[kind]}`} onClick={() => setOpen((o) => !o)}>
        {label}
      </button>
      {open && (
        <div className="shm-panel" role="dialog" aria-label={`Share ${WHAT[kind]}`} data-tour="share-panel">
          {!data && !error && <p className="share-note">One moment…</p>}
          {data && (
            <>
              {data.state.canPublic && <ShareLinkPanel ops={ops} state={data.state} base={data.base} />}
              <ShareTeammatePanel ops={ops} state={data.state} />
            </>
          )}
          {error && <p className="share-note share-note-bad" role="alert">{error}</p>}
          {note && <p className="share-note" role="status">{note}</p>}
        </div>
      )}
    </div>
  );
}
