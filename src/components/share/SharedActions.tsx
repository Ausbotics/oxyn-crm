"use client";

import { useOptimistic, useState, useTransition } from "react";
import { revokeShare } from "@/app/share-actions";

/** Copy the link / switch the share off, for one row on the Shared page. */
export function SharedActions({ shareId, url }: { shareId: string; url: string | null }) {
  const [copied, setCopied] = useState(false);
  const [off, setOff] = useState(false);
  // Stop sharing shows "Turned off" at once. If the server says no, the row goes back and says why.
  const [gone, showGone] = useOptimistic<boolean, boolean>(off, (_before, next) => next);
  const [failed, setFailed] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (gone) return <span className="shared-meta">Turned off</span>;
  return (
    <div className="shared-actions" data-tour="shares-actions">
      {url && (
        <button
          type="button"
          className={`btn btn-sm ${copied ? "done" : ""}`}
          data-tip="Copy the link"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(`${window.location.origin}${url}`);
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2000);
            } catch {
              window.prompt("Copy this link", `${window.location.origin}${url}`);
            }
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      )}
      <button
        type="button"
        className="btn btn-quiet btn-sm"
        disabled={pending}
        data-tip="Anyone with the link will see “no longer available”"
        onClick={() =>
          start(async () => {
            setFailed(null);
            showGone(true);
            try {
              const r = await revokeShare(shareId);
              if (r.ok) setOff(true);
              else setFailed(r.message);
            } catch {
              setFailed("Couldn't turn that off just now. Please try again.");
            }
          })
        }
      >
        {pending ? "Turning off…" : url ? "Stop sharing" : "Take back"}
      </button>
      {failed && (
        <p className="share-note share-note-bad" role="alert">
          {failed}
        </p>
      )}
    </div>
  );
}
