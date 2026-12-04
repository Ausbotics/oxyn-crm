"use client";

import type { ReactNode } from "react";
import type { LeadField } from "@/lib/leads";
import type { LeadValues } from "./use-lead-values";

function ErrorLine({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span className="error" id={id} role="alert">
      {children}
    </span>
  );
}

/** One text box with an optional list of earlier answers to pick from. */
export function LeadText({
  idPrefix,
  name,
  label,
  values,
  set,
  list,
  suggestions,
  type = "text",
  placeholder,
  required,
  autoFocus,
  disabled,
  hint,
  error,
  onBlur,
  autoComplete = "off",
}: {
  idPrefix: string;
  name: LeadField;
  label: string;
  values: LeadValues;
  set: (k: LeadField, v: string) => void;
  list?: string;
  suggestions?: string[];
  type?: string;
  placeholder?: string;
  required?: boolean;
  autoFocus?: boolean;
  disabled?: boolean;
  hint?: string;
  error?: string;
  onBlur?: () => void;
  autoComplete?: string;
}) {
  const id = `${idPrefix}-${name}`;
  const notes = [error ? `${id}-error` : "", hint ? `${id}-hint` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span className="req" aria-hidden="true"> *</span>}
      </label>
      <input
        id={id}
        name={disabled ? undefined : name}
        type={type}
        className="input"
        value={values[name]}
        onChange={(e) => set(name, e.target.value)}
        onBlur={onBlur}
        required={required}
        autoFocus={autoFocus}
        disabled={disabled}
        maxLength={300}
        placeholder={placeholder}
        autoComplete={autoComplete}
        list={suggestions?.length ? list : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={notes}
        spellCheck={type === "email" ? false : undefined}
        autoCapitalize={type === "email" ? "off" : undefined}
      />
      {suggestions?.length && list ? (
        <datalist id={list}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      ) : null}
      {hint && <span className="hint" id={`${id}-hint`}>{hint}</span>}
      {error && <ErrorLine id={`${id}-error`}>{error}</ErrorLine>}
    </div>
  );
}
