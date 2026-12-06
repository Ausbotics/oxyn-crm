"use client";

import Link from "next/link";
import { useState } from "react";
import { PendingLabel } from "@/components/SubmitButton";
import { authClient } from "@/lib/client/auth-client";
import { safeNext } from "@/lib/safe-next";
import { authErrorText } from "./errors";
import { PasswordField } from "./PasswordField";

export function LoginForm({ next, email: startEmail = "" }: { next?: string; email?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wrong, setWrong] = useState<"" | "both" | "email">("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "").trim().toLowerCase();
    const password = String(fd.get("password") ?? "");
    setError("");
    setWrong("");
    setBusy(true);
    const { error: err } = await authClient.signIn.email({ email, password }).catch(() => ({ error: { status: 0 } as { status: number } }));
    if (err) {
      setBusy(false);
      setError(authErrorText(err));
      const code = (err as { code?: string }).code;
      setWrong(code === "INVALID_EMAIL_OR_PASSWORD" ? "both" : code === "INVALID_EMAIL" ? "email" : "");
      return;
    }
    window.location.assign(safeNext(next, "/"));
  }

  return (
    <form className="form" onSubmit={submit}>
      {error && (
        <div className="notice notice-error auth-error" role="alert">
          {error}
        </div>
      )}
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" className="input" required autoFocus={!startEmail} autoComplete="email" defaultValue={startEmail} aria-invalid={wrong !== "" || undefined} />
      </div>
      <PasswordField id="password" label="Password" autoComplete="current-password" invalid={wrong === "both"} autoFocus={Boolean(startEmail)} minLength={1} />
      <button type="submit" className="btn btn-primary btn-lg tb" disabled={busy} aria-busy={busy || undefined}>
        <PendingLabel pending={busy} pendingText="Signing in…">
          Sign in
        </PendingLabel>
      </button>
      <p className="auth-switch">
        New here? <Link href="/signup">Start your organization</Link>
      </p>
    </form>
  );
}
