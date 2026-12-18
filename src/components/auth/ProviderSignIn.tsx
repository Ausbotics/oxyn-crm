"use client";

import { useState } from "react";
import { PendingLabel } from "@/components/SubmitButton";
import { authClient } from "@/lib/client/auth-client";
import { TERMS_VERSION } from "@/lib/legal";
import { safeNext } from "@/lib/safe-next";
import { authErrorText } from "./errors";

export type ProviderButton = { id: string; label: string };

type Props = {
  providers: ProviderButton[];
  /** "signup" may make a new account (terms must be agreed first); "login" only signs in to one that exists. */
  mode: "login" | "signup";
  /** Where to go after signing in (a path on this site). */
  next?: string;
  /** Sign-up only: whether the terms box is ticked. The server checks this again. */
  termsAgreed?: boolean;
  /** Sign-up only: called instead of leaving when the terms box isn't ticked. */
  onNeedTerms?: () => void;
};

/** This page without any ?error= from an earlier try, to come back to if this one fails. */
function hereWithoutError(): string {
  const url = new URL(window.location.href);
  url.searchParams.delete("error");
  url.searchParams.delete("error_description");
  return safeNext(`${url.pathname}${url.search}`, url.pathname);
}

export function ProviderSignIn({ providers, mode, next, termsAgreed = false, onNeedTerms }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  if (providers.length === 0) return null;

  async function start(provider: ProviderButton) {
    if (busy) return;
    if (mode === "signup" && !termsAgreed) {
      onNeedTerms?.();
      return;
    }
    setError("");
    setBusy(provider.id);
    const signup = mode === "signup";
    // On success the client follows Better Auth's answer to the provider's page; only a failure comes back here.
    const { error: err } = await authClient.signIn
      .social({
        provider: provider.id,
        callbackURL: safeNext(next, "/"),
        errorCallbackURL: hereWithoutError(),
        ...(signup
          ? { requestSignUp: true, newUserCallbackURL: "/signup/organization", additionalData: { termsVersion: TERMS_VERSION } }
          : {}),
      })
      .catch(() => ({ error: { status: 0 } as { status: number } }));
    if (err) {
      setBusy(null);
      setError(authErrorText(err));
    }
  }

  return (
    <div className="auth-providers">
      {error && (
        <div className="notice notice-error auth-error" role="alert">
          {error}
        </div>
      )}
      {providers.map((p) => (
        <button
          key={p.id}
          type="button"
          className="btn btn-lg auth-provider-btn"
          onClick={() => start(p)}
          disabled={busy !== null}
          aria-busy={busy === p.id || undefined}
        >
          {p.id === "google" && <GoogleMark />}
          <PendingLabel pending={busy === p.id} pendingText={`Opening ${p.label}…`}>
            {mode === "signup" ? `Sign up with ${p.label}` : `Continue with ${p.label}`}
          </PendingLabel>
        </button>
      ))}
      <div className="auth-divider" role="separator" aria-label="or">
        <span>or</span>
      </div>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}
