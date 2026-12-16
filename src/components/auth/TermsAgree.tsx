"use client";

import Link from "next/link";

/** The sign-up agreement. Unticked by default: agreeing has to be a clear, active choice. */
export function TermsAgree({ checked, error, onChange }: { checked: boolean; error: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="field terms-agree">
      <label className="terms-agree-row" htmlFor="terms-agree">
        <input
          id="terms-agree"
          name="termsAgree"
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.currentTarget.checked)}
          aria-invalid={error || undefined}
          aria-describedby={error ? "terms-agree-error" : undefined}
        />
        <span>
          I agree to the{" "}
          <Link href="/terms" target="_blank" rel="noopener">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/privacy" target="_blank" rel="noopener">
            Privacy Policy
          </Link>
          .
        </span>
      </label>
      {error && (
        <span className="error" id="terms-agree-error" role="alert">
          Tick this to create your account.
        </span>
      )}
    </div>
  );
}
