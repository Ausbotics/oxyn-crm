"use client";

import { useState, useTransition } from "react";
import { revokeShare } from "@/app/share-actions";

/** Copy the link / switch the share off, for one row on the Shared page. */
export function SharedActions({ shareId, url }: { shareId: string; url: string | null }) {
  const [copied, setCopied] = useState(false);
  const [gone, setGone] = useState(false);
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
            const r = await revokeShare(shareId);
            if (r.ok) setGone(true);
          })
        }
      >
        {pending ? "Turning off…" : url ? "Stop sharing" : "Take back"}
      </button>
    </div>
  );
}
