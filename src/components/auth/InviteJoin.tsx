"use client";

import { useState } from "react";
import { choosePasswordForInvite } from "@/app/invite-actions";
import { inviteAccepted } from "@/app/team-actions";
import { PendingLabel } from "@/components/SubmitButton";
import { authClient } from "@/lib/client/auth-client";
import { authErrorText, type AuthProblem } from "./errors";
import { PasswordField } from "./PasswordField";

type Mode = "signup" | "signin" | "accept" | "setpassword";

const offline = { status: 0 } as const;

/**
 * Joining an organization from an invite link. Depending on who is looking:
 * a new person makes their account (with the invited email), someone with an account signs in,
 * someone already signed in with the right email just presses Join. Better Auth accepts the
 * invitation, then the app notes it and opens the organization.
 */
export function InviteJoin({ invitationId, email, orgName, mode: startMode }: { invitationId: string; email: string; orgName: string; mode: Mode }) {
  const [mode, setMode] = useState<Mode>(startMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function join(): Promise<AuthProblem | null> {
    const { error: err } = await authClient.organization.acceptInvitation({ invitationId }).catch(() => ({ error: offline }));
    if (err && (err as { code?: string }).code !== "USER_IS_ALREADY_A_MEMBER_OF_THIS_ORGANIZATION") return err;
    const { next } = await inviteAccepted(invitationId).catch(() => ({ next: "/" }));
    window.location.assign(next);
    return null;
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "").trim();
    const password = String(fd.get("password") ?? "");
    const fail = (text: string) => {
      setBusy(false);
      setError(text);
    };
    if (mode === "setpassword" && password.length < 8) return fail("Your password needs at least 8 characters.");
    if (mode === "signup") {
      if (!name) return fail("Tell us your name, so your team knows who you are.");
      if (password.length < 8) return fail("Your password needs at least 8 characters.");
    }
    setError("");
    setBusy(true);
    if (mode === "signup") {
      const { error: err } = await authClient.signUp.email({ name, email, password }).catch(() => ({ error: offline }));
      if (err) {
        // Already has an account after all: switch to signing in.
        if ((err as { code?: string }).code?.startsWith("USER_ALREADY")) {
          setMode("signin");
          return fail("You already have an account with this email. Sign in to join.");
        }
        return fail(authErrorText(err));
      }
    } else if (mode === "setpassword") {
      // First password for an account that never had one; then sign in with it like anyone else.
      const made = await choosePasswordForInvite(invitationId, password).catch(() => ({ error: "We couldn't reach OxynCRM. Check your internet connection and try again." }));
      if (made.error) return fail(made.error);
      const { error: err } = await authClient.signIn.email({ email, password }).catch(() => ({ error: offline }));
      if (err) return fail(authErrorText(err));
    } else if (mode === "signin") {
      const { error: err } = await authClient.signIn.email({ email, password }).catch(() => ({ error: offline }));
      if (err) return fail(authErrorText(err));
    }
    const problem = await join();
    if (problem) fail(authErrorText(problem));
  }

  const label = mode === "signup" ? "Create account and join" : mode === "setpassword" ? "Set password and join" : mode === "signin" ? "Sign in and join" : `Join ${orgName}`;
  const pending = mode === "signup" ? "Creating your account…" : mode === "setpassword" ? "Setting your password…" : mode === "signin" ? "Signing in…" : "Joining…";

  return (
    <form className="form" onSubmit={submit} noValidate>
      {error && (
        <div className="notice notice-error auth-error" role="alert">
          {error}
        </div>
      )}
      {mode !== "accept" && (
        <div className="field">
          <label htmlFor="invite-email">Email</label>
          <input id="invite-email" className="input" type="email" value={email} readOnly aria-describedby="invite-email-hint" />
          <span className="hint" id="invite-email-hint">
            The invite is for this email.
          </span>
        </div>
      )}
      {mode === "signup" && (
        <div className="field">
          <label htmlFor="name">Your name</label>
          <input id="name" name="name" className="input" required autoFocus autoComplete="name" maxLength={60} placeholder="Riya Kapoor" />
        </div>
      )}
      {(mode === "signup" || mode === "setpassword") && (
        <PasswordField
          id="password"
          label="Choose a password"
          autoComplete="new-password"
          hint={mode === "setpassword" ? "You already have an account here, but no password yet. Choose one now. At least 8 characters." : "At least 8 characters."}
          autoFocus={mode === "setpassword"}
          invalid={/password/i.test(error)}
        />
      )}
      {mode === "signin" && <PasswordField id="password" label="Your password" autoComplete="current-password" autoFocus invalid={Boolean(error)} minLength={1} />}
      <button type="submit" className="btn btn-primary btn-lg tb" disabled={busy} aria-busy={busy || undefined}>
        <PendingLabel pending={busy} pendingText={pending}>
          {label}
        </PendingLabel>
      </button>
      {mode === "signup" && (
        <p className="auth-switch">
          Already have an account?{" "}
          <button type="button" className="link-btn" onClick={() => { setError(""); setMode("signin"); }}>
            Sign in instead
          </button>
        </p>
      )}
      {mode === "signin" && startMode === "signup" && (
        <p className="auth-switch">
          New to OxynCRM?{" "}
          <button type="button" className="link-btn" onClick={() => { setError(""); setMode("signup"); }}>
            Create an account
          </button>
        </p>
      )}
    </form>
  );
}
