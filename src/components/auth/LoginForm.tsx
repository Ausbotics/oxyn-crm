"use client";

import { useRef, useState } from "react";
import { PendingLabel } from "@/components/SubmitButton";
import { authClient } from "@/lib/client/auth-client";
import { safeNext } from "@/lib/safe-next";
import { authErrorText } from "./errors";
import { PasswordField } from "./PasswordField";

export function LoginForm({
  next,
  email: startEmail = "",
}: {
  next?: string;
  email?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [wrong, setWrong] = useState<"" | "both" | "email">("");
  const [forgot, setForgot] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const pwRef = useRef<HTMLInputElement>(null);

  function clearError() {
    if (error) setError("");
    if (wrong) setWrong("");
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    const email = String(fd.get("email") ?? "")
      .trim()
      .toLowerCase();
    const password = String(fd.get("password") ?? "");
    setError("");
    setWrong("");
    setBusy(true);
    const { data, error: err } = await authClient.signIn
      .email({ email, password })
      .catch(() => ({ data: null, error: { status: 0 } as { status: number } }));
    if (err) {
      setBusy(false);
      setError(authErrorText(err));
      const code = (err as { code?: string }).code;
      const kind =
        code === "INVALID_EMAIL_OR_PASSWORD"
          ? "both"
          : code === "INVALID_EMAIL"
            ? "email"
            : "";
      setWrong(kind);
      // Put the cursor where the fix most likely is: a bad email, or a retyped password.
      if (kind === "email") emailRef.current?.select();
      else if (kind === "both") pwRef.current?.select();
      return;
    }
    // Signing in to connect an agent (MCP): Better Auth answers with where the OAuth flow continues.
    const onward = (data as { redirect?: unknown; url?: unknown } | null) ?? null;
    if (onward?.redirect && typeof onward.url === "string") {
      window.location.assign(onward.url);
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
        <label htmlFor="email">Work email</label>
        <input
          ref={emailRef}
          id="email"
          name="email"
          type="email"
          inputMode="email"
          className="input"
          placeholder="you@company.com"
          required
          autoFocus={!startEmail}
          autoComplete="username email"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={startEmail}
          aria-invalid={wrong !== "" || undefined}
          onInput={clearError}
        />
      </div>
      <PasswordField
        id="password"
        label="Password"
        autoComplete="current-password"
        invalid={wrong === "both"}
        autoFocus={Boolean(startEmail)}
        minLength={1}
        inputRef={pwRef}
        onInput={clearError}
        aside={
          <button
            type="button"
            className="link-btn field-aside"
            aria-expanded={forgot}
            aria-controls="forgot-help"
            onClick={() => setForgot((f) => !f)}
          >
            Forgot password?
          </button>
        }
      />
      {forgot && (
        <div id="forgot-help" className="auth-help" role="note">
          Ask your organization&apos;s owner or an admin. They can make you a
          reset link from your row on the <strong>Team</strong> page.
        </div>
      )}
      <button
        type="submit"
        className="btn btn-primary btn-lg tb"
        disabled={busy}
        aria-busy={busy || undefined}
      >
        <PendingLabel pending={busy} pendingText="Signing in…">
          Sign in
        </PendingLabel>
      </button>
    </form>
  );
}
