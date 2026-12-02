"use client";

import { useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { createShareLink, stopSharing } from "@/app/share-actions";
import type { ShareState } from "@/server/services/share.service";
import type { ShareOps } from "./share-ops";

function when(iso: string | null) {
  if (!iso) return "Never runs out";
  const d = new Date(iso);
  return `Works until ${d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`;
}

/** The "Link anyone can open" part: copy, make a new link, or stop sharing. */
export function ShareLinkPanel({ ops, state, base }: { ops: ShareOps; state: ShareState; base: string }) {
  const { kind, targetId, busy, setBusy, setError, setNote, reload } = ops;
  const [expiry, setExpiry] = useState("never");
  const [copied, setCopied] = useState(false);
  const [, start] = useTransition();
  // Stop sharing switches the link off at once. If the server says no, the link comes back.
  const [shown, switchOff] = useOptimistic<ShareState, ShareState>(state, (_before, next) => next);
  const field = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(t);
  }, [copied]);

  const link = shown.link ? `${base}${shown.link.path}` : null;
  const legacy = shown.legacyPath ? `${base}${shown.legacyPath}` : null;

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      field.current?.select();
      setNote("Couldn't copy by itself. The link is selected: press Ctrl+C or ⌘C.");
    }
  };

  const makeLink = () => {
    setBusy("link");
    setError(null);
    setNote(null);
    start(async () => {
      try {
        const r = await createShareLink(kind, targetId, expiry);
        if (!r.ok) setError(r.message);
        else {
          await reload();
          await copy(r.url);
        }
      } catch {
        setError("Couldn't make the link just now. Please try again.");
      } finally {
        setBusy(null);
      }
    });
  };

  const stop = () => {
    setBusy("stop");
    setError(null);
    start(async () => {
      switchOff({ ...state, link: null, legacyPath: null });
      try {
        const r = await stopSharing(kind, targetId);
        if (!r.ok) setError(r.message);
        else {
          setNote("The link is off. Anyone who has it can't open it now.");
          await reload();
        }
      } catch {
        // The link comes back (the optimistic change is dropped), so say it is still on.
        setError("Couldn't stop sharing just now. The link is still on. Please try again.");
      } finally {
        setBusy(null);
      }
    });
  };

  return (
    <section className="shm-sec" data-tour="share-link">
      <h3>Link anyone can open</h3>
      <p className="share-note">They can look, not change anything{kind === "email" ? ", and they never see your notes" : ""}. They don&apos;t need to sign in.</p>
      {link ? (
        <>
          <div className="share-row">
            <input ref={field} className="input share-input" readOnly value={link} aria-label="Public link" onFocus={(e) => e.currentTarget.select()} />
            <button type="button" className={`btn btn-sm ${copied ? "done" : "btn-primary"}`} onClick={() => copy(link)}>
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="share-note">
            {when(shown.link!.expiresAt)} · opened {shown.link!.views} {shown.link!.views === 1 ? "time" : "times"}
          </p>
        </>
      ) : legacy ? (
        <div className="share-row">
          <input ref={field} className="input share-input" readOnly value={legacy} aria-label="Earlier public link" onFocus={(e) => e.currentTarget.select()} />
          <button type="button" className={`btn btn-sm ${copied ? "done" : ""}`} onClick={() => copy(legacy)}>
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      ) : null}
      <div className="share-row">
        <label className="shm-lbl" htmlFor="shm-exp">
          {link ? "New link, runs out" : "Runs out"}
        </label>
        <select id="shm-exp" className="input shm-select" value={expiry} onChange={(e) => setExpiry(e.target.value)}>
          <option value="never">Never</option>
          <option value="7">After 7 days</option>
          <option value="30">After 30 days</option>
        </select>
        <button type="button" className="btn btn-sm btn-primary" disabled={busy !== null} onClick={makeLink} data-tip="Makes a link and copies it">
          {busy === "link" ? "Making link…" : link ? "Make new link" : "Copy public link"}
        </button>
      </div>
      {(link || legacy) && (
        <button type="button" className="btn btn-quiet btn-sm shm-stop" disabled={busy !== null} onClick={stop} data-tip="Anyone with the link will see “no longer available”">
          {busy === "stop" ? "Stopping…" : "Stop sharing"}
        </button>
      )}
    </section>
  );
}
