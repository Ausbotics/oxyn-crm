"use client";

import { useState } from "react";
import { PendingLabel } from "@/components/SubmitButton";
import { authClient } from "@/lib/client/auth-client";

/** Allow or deny. The OAuth client plugin attaches the signed request from this page's address. */
export function ConsentButtons() {
  const [busy, setBusy] = useState<"" | "allow" | "deny">("");
  const [error, setError] = useState("");

  async function answer(accept: boolean) {
    if (busy) return;
    setBusy(accept ? "allow" : "deny");
    setError("");
    const { data, error: err } = await authClient
      .$fetch<{ redirect?: boolean; url?: string }>("/oauth2/consent", { method: "POST", body: { accept } })
      .catch(() => ({ data: null, error: { status: 0 } }));
    if (!err && data?.url) {
      window.location.assign(data.url);
      return;
    }
    setBusy("");
    setError("Couldn't connect. Go back to your agent and connect again.");
  }

  return (
    <>
      {error && (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      )}
      <div className="consent-actions">
        <button type="button" className="btn btn-primary btn-lg" disabled={Boolean(busy)} onClick={() => answer(true)}>
          <PendingLabel pending={busy === "allow"} pendingText="Connecting…">
            Allow
          </PendingLabel>
        </button>
        <button type="button" className="btn btn-quiet btn-lg" disabled={Boolean(busy)} onClick={() => answer(false)}>
          Deny
        </button>
      </div>
    </>
  );
}
