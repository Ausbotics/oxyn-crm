"use client";

import Link from "next/link";
import { useState } from "react";
import { createOrganization } from "@/app/organization-actions";
import { PendingLabel } from "@/components/SubmitButton";
import { authClient } from "@/lib/client/auth-client";
import { authErrorText } from "./errors";
import { PasswordField } from "./PasswordField";

type Field = "name" | "email" | "password" | "org" | "";

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

function timeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

/**
 * "Start your organization". Signed out: your name, email and a password make your account
 * (Better Auth), then the organization is made with you as its owner. Signed in (`account={false}`):
 * only the organization's name.
 */
export function SignupForm({ account = true, cta = "Create my organization" }: { account?: boolean; cta?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ text: string; field: Field } | null>(null);
  // Once the account exists, a second press only needs to make the organization.
  const [made, setMade] = useState(!account);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "").trim();
    const email = String(fd.get("email") ?? "").trim().toLowerCase();
    const password = String(fd.get("password") ?? "");
    const org = String(fd.get("org") ?? "").trim();

    const fail = (text: string, field: Field = "") => {
      setBusy(false);
      setError({ text, field });
    };
    if (!made) {
      if (!name) return fail("Tell us your name, so your team knows who you are.", "name");
      if (!isEmail(email)) return fail("That email address doesn't look right. It should look like riya@acme.com.", "email");
      if (password.length < 8) return fail("Your password needs at least 8 characters.", "password");
    }
    if (org.length < 2) return fail("Give your organization a name (at least 2 letters).", "org");

    setError(null);
    setBusy(true);
    if (!made) {
      const { error: err } = await authClient.signUp.email({ name, email, password }).catch(() => ({ error: { status: 0 } as { status: number; code?: string } }));
      if (err) {
        const code = (err as { code?: string }).code ?? "";
        return fail(authErrorText(err), code.startsWith("USER_ALREADY") || code === "INVALID_EMAIL" ? "email" : code.startsWith("PASSWORD") ? "password" : "");
      }
      setMade(true);
    }
    const out = new FormData();
    out.set("org", org);
    out.set("timezone", timeZone());
    const r = await createOrganization({}, out).catch(() => ({ error: "We couldn't reach OxynCRM. Check your internet connection and try again.", next: undefined, field: undefined }));
    if (r.error || !r.next) return fail(r.error ?? "Something went wrong just now. Please try again.", "org");
    window.location.assign(r.next);
  }

  const bad = (f: Field) => (error?.field === f ? true : undefined);

  return (
    <form className="form" onSubmit={submit} noValidate>
      {error && (
        <div className="notice notice-error auth-error" role="alert">
          <span>
            {error.text}
            {error.field === "email" && /Sign in/.test(error.text) && (
              <>
                {" "}
                <Link href="/login">Go to sign in</Link>
              </>
            )}
          </span>
        </div>
      )}
      {account && !made && (
        <>
          <div className="field">
            <label htmlFor="name">Your name</label>
            <input id="name" name="name" className="input" required autoFocus autoComplete="name" maxLength={60} placeholder="Riya Kapoor" aria-invalid={bad("name")} />
          </div>
          <div className="field">
            <label htmlFor="email">Work email</label>
            <input id="email" name="email" type="email" className="input" required autoComplete="email" placeholder="riya@acme.com" aria-invalid={bad("email")} />
          </div>
          <PasswordField id="password" label="Choose a password" autoComplete="new-password" hint="At least 8 characters." invalid={bad("password")} />
        </>
      )}
      <div className="field">
        <label htmlFor="org">Organization name</label>
        <input
          id="org"
          name="org"
          className="input"
          required
          maxLength={60}
          autoFocus={!account || made}
          autoComplete="organization"
          placeholder="Acme Sales"
          aria-invalid={bad("org")}
          aria-describedby="org-hint"
        />
        <span className="hint" id="org-hint">
          Usually your company or team. You can change it later.
        </span>
      </div>
      <button type="submit" className="btn btn-primary btn-lg tb" disabled={busy} aria-busy={busy || undefined}>
        <PendingLabel pending={busy} pendingText={made ? "Setting things up…" : "Creating your account…"}>
          {cta}
        </PendingLabel>
      </button>
    </form>
  );
}
