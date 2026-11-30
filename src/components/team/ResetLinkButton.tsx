"use client";

import { useState } from "react";
import { CopyTextButton } from "@/components/Copy";
import { PendingLabel } from "@/components/SubmitButton";

type Made = { error?: string; url?: string; expiresAt?: string };

/**
 * "Make a password reset link": the app never sends email, so the link is shown to copy and pass on.
 * `make` is a server action (team page: for someone in your organization; admin console: for anyone).
 */
export function ResetLinkButton({ name, make, label = "Reset password" }: { name: string; make: () => Promise<Made>; label?: string }) {
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<{ url: string } | null>(null);
  const [error, setError] = useState("");

  async function press() {
    if (busy) return;
    setBusy(true);
    setError("");
    const r: Made = await make().catch(() => ({ error: "Something went wrong just now. Please try again." }));
    setBusy(false);
    if (r.error || !r.url) setError(r.error ?? "Couldn't make a link. Please try again.");
    else setLink({ url: r.url });
  }

  return (
    <>
      <button type="button" className="btn btn-sm btn-quiet" onClick={press} disabled={busy} aria-busy={busy || undefined} data-tip={`Make a password reset link for ${name}`}>
        <PendingLabel pending={busy} pendingText="Making link…">
          {label}
        </PendingLabel>
      </button>
      {error && (
        <p className="member-error reset-error" role="alert">
          {error}
        </p>
      )}
      {link && (
        <section className="reset-link notice notice-info" role="status" aria-label={`Password reset link for ${name}`}>
          <div className="invite-top">
            <b>Password reset link for {name}</b>
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => setLink(null)}>
              Hide
            </button>
          </div>
          <p>Send it to them yourself. They open it and choose a new password. It works for 24 hours and signs them out of other devices.</p>
          <div className="invite-link">
            <div className="code-line">{link.url}</div>
            <CopyTextButton text={link.url} label="Copy link" />
          </div>
        </section>
      )}
    </>
  );
}
