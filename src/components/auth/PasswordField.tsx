"use client";

import { useState } from "react";

export function PasswordField({
  id,
  name = "password",
  label,
  autoComplete,
  hint,
  error,
  invalid,
  autoFocus,
  minLength = 8,
}: {
  id: string;
  name?: string;
  label: string;
  autoComplete: "current-password" | "new-password";
  hint?: string;
  /** Shown under the field and read out with it. */
  error?: string;
  invalid?: boolean;
  autoFocus?: boolean;
  minLength?: number;
}) {
  const [shown, setShown] = useState(false);
  // An error replaces the hint: it says the same thing, more urgently.
  const showHint = hint && !error;
  const describedBy = [error ? `${id}-error` : "", showHint ? `${id}-hint` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="pw-wrap">
        <input
          id={id}
          name={name}
          type={shown ? "text" : "password"}
          className="input pw-input"
          required
          minLength={minLength}
          autoFocus={autoFocus}
          autoComplete={autoComplete}
          aria-invalid={invalid || Boolean(error) || undefined}
          aria-describedby={describedBy}
        />
        <button
          type="button"
          className="pw-toggle"
          onClick={() => setShown((s) => !s)}
          aria-label={shown ? "Hide password" : "Show password"}
          aria-controls={id}
        >
          {shown ? <EyeOff /> : <Eye />}
          <span aria-hidden="true">{shown ? "Hide" : "Show"}</span>
        </button>
      </div>
      {error && (
        <span className="error" id={`${id}-error`}>
          {error}
        </span>
      )}
      {showHint && (
        <span className="hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
    </div>
  );
}

function Eye() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function EyeOff() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 3l18 18" />
      <path d="M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.8 9.8 0 0 0 5.4-1.6" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}
