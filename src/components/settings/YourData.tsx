"use client";

import { useActionState, useState } from "react";
import { deleteMyAccount, type DeleteAccountState } from "@/app/session-actions";
import { Notice } from "@/components/ui";
import { PasswordField } from "@/components/auth/PasswordField";
import { PendingLabel } from "@/components/SubmitButton";

export function DownloadMyData() {
  return (
    <section className="card">
      <div className="card-head"><h2>Download your data</h2></div>
      <div className="card-pad form">
        <p className="muted">
          A file with everything OxynCRM stores about you: your account, the emails you logged, leads you added or hold,
          your activity, templates, notifications and your security log. Passwords and link secrets are never included.
        </p>
        <div className="actions">
          <a className="btn" href="/api/export/me" download>
            Download my data (JSON)
          </a>
        </div>
      </div>
    </section>
  );
}

export function DeleteMyAccount({ blockedBy }: { blockedBy: string | null }) {
  const [armed, setArmed] = useState(false);
  const [state, action, pending] = useActionState<DeleteAccountState, FormData>(deleteMyAccount, {});
  return (
    <section className="card danger-card">
      <div className="card-head"><h2>Delete your account</h2></div>
      <div className="card-pad form">
        <p className="muted">
          This deletes your account, your sign-in and the emails you logged, straight away. Leads you added stay with
          your organization. If you&apos;re the only person in an organization, it is deleted too. This can&apos;t be undone,
          so download your data first if you want a copy.
        </p>
        {blockedBy ? (
          <Notice kind="info">{blockedBy}</Notice>
        ) : !armed ? (
          <div className="actions">
            <button type="button" className="btn btn-danger" onClick={() => setArmed(true)}>
              Delete my account…
            </button>
          </div>
        ) : (
          <form action={action} className="form">
            {state.error && <Notice kind="error">{state.error}</Notice>}
            <PasswordField id="delete-current" name="current" label="Your password" autoComplete="current-password" minLength={1} invalid={state.field === "current"} autoFocus />
            <div className="field">
              <label htmlFor="delete-confirm">Type DELETE to confirm</label>
              <input id="delete-confirm" name="confirm" className="input" autoComplete="off" autoCapitalize="characters" spellCheck={false} required aria-invalid={state.field === "confirm" || undefined} />
            </div>
            <div className="actions">
              <button type="submit" className="btn btn-danger" disabled={pending} aria-busy={pending || undefined}>
                <PendingLabel pending={pending} pendingText="Deleting…">Delete my account forever</PendingLabel>
              </button>
              <button type="button" className="btn btn-quiet" disabled={pending} onClick={() => setArmed(false)}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
