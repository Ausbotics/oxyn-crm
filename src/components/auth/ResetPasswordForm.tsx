"use client";

import { useState } from "react";
import { PendingLabel } from "@/components/SubmitButton";
import { authClient } from "@/lib/client/auth-client";
import { authErrorText } from "./errors";
import { PasswordField } from "./PasswordField";

/** New password twice, then back to sign in with a note that it worked. */
export function ResetPasswordForm({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    const password = String(fd.get("password") ?? "");
    const confirm = String(fd.get("confirm") ?? "");
    if (password.length < 8) return setError("Your password needs at least 8 characters.");
    if (password !== confirm) return setError("The two passwords are different. Type the same one twice.");
    setError("");
    setBusy(true);
    const { error: err } = await authClient.resetPassword({ newPassword: password, token }).catch(() => ({ error: { status: 0 } as { status: number; code?: string } }));
    if (err) {
      setBusy(false);
      setError((err as { code?: string }).code === "INVALID_TOKEN" ? "This link has expired or was already used. Ask for a new one." : authErrorText(err));
      return;
    }
    window.location.assign("/login?reset=1");
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      {error && (
        <div className="notice notice-error auth-error" role="alert">
          {error}
        </div>
      )}
      <PasswordField id="password" label="New password" autoComplete="new-password" hint="At least 8 characters." autoFocus invalid={/password|characters/i.test(error)} />
      <div className="field">
        <label htmlFor="confirm">Type it again</label>
        <input id="confirm" name="confirm" type="password" className="input" required autoComplete="new-password" aria-invalid={/different/.test(error) || undefined} />
      </div>
      <button type="submit" className="btn btn-primary btn-lg tb" disabled={busy} aria-busy={busy || undefined}>
        <PendingLabel pending={busy} pendingText="Saving…">
          Save new password
        </PendingLabel>
      </button>
    </form>
  );
}
