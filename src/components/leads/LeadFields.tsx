"use client";

import { useId, useState, type ReactNode } from "react";
import { FormRow, FormSection } from "@/components/FormModal";
import { SearchBar } from "@/components/SearchBar";
import { isEmail } from "@/lib/format";
import type { LeadField, LeadFormState } from "@/lib/leads";
import { nameFromEmail, tidySite } from "./lead-format";
import { LeadPreview } from "./LeadPreview";
import { TagInput } from "./TagInput";

export type LeadValues = Record<LeadField, string>;
export type LeadSuggestions = { companies?: string[]; industries?: string[]; countries?: string[]; sources?: string[]; tags?: string[] };

const EMPTY: LeadValues = { email: "", name: "", company: "", title: "", phone: "", website: "", city: "", country: "", industry: "", source: "", tags: "", notes: "" };

/** What's typed in the form. It lives with the pop-up so the preview and the save buttons can see it. */
export function useLeadValues(initial: Partial<Record<LeadField, string | null>> = {}) {
  const [values, setValues] = useState<LeadValues>(() => {
    const v = { ...EMPTY };
    for (const k of Object.keys(EMPTY) as LeadField[]) v[k] = initial[k] ?? "";
    return v;
  });
  const set = (key: LeadField, value: string) => setValues((v) => ({ ...v, [key]: value }));
  const reset = (keep: LeadField[] = []) => setValues((v) => ({ ...EMPTY, ...Object.fromEntries(keep.map((k) => [k, v[k]])) }));
  return { values, set, reset };
}

function ErrorLine({ id, children }: { id: string; children: ReactNode }) {
  return (
    <span className="error" id={id} role="alert">
      {children}
    </span>
  );
}

/** One text box with an optional list of earlier answers to pick from. */
function Text({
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

/** The lead's details as grouped fields, shared by the Add and Edit pop-ups. Put it inside a FormModal. */
export function LeadFields({
  idPrefix,
  state,
  values,
  set,
  suggestions = {},
  lockEmail = false,
  autoFocusEmail = true,
  side,
}: {
  idPrefix: string;
  state: LeadFormState;
  values: LeadValues;
  set: (k: LeadField, v: string) => void;
  suggestions?: LeadSuggestions;
  lockEmail?: boolean;
  autoFocusEmail?: boolean;
  /** Shown in the right-hand column, under the preview. */
  side?: ReactNode;
}) {
  const uid = useId();
  const dl = (n: string) => `${uid}-${n}`;
  const [blurred, setBlurred] = useState(false);
  const email = values.email.trim();
  const mine = !email ? "Enter their email address." : !isEmail(email) ? "That email address doesn't look right. It should look like priya@acme.com." : undefined;
  // An answer from the server counts only while the email is still what was sent.
  const fromServer = state.field === "email" && state.values?.email === email.toLowerCase() ? state.error : undefined;
  const emailError = fromServer ?? (blurred && email ? mine : undefined);
  const guess = values.name.trim() ? "" : nameFromEmail(email);

  return (
    <div className="form-cols">
      <div className="form-main">
        <FormSection title="Who">
          <Text
            idPrefix={idPrefix}
            name="email"
            label="Email"
            type="email"
            values={values}
            set={set}
            required
            autoFocus={autoFocusEmail && !lockEmail}
            disabled={lockEmail}
            placeholder="priya@acme.com"
            autoComplete="off"
            hint={lockEmail ? "Can't change the email once someone has started on this lead." : undefined}
            error={emailError}
            onBlur={() => setBlurred(true)}
          />
          <FormRow>
            <Text idPrefix={idPrefix} name="name" label="Name" values={values} set={set} placeholder={guess || "Priya Sharma"} autoComplete="off" />
            <Text idPrefix={idPrefix} name="title" label="Job title" values={values} set={set} placeholder="Head of Sales" />
          </FormRow>
          <Text idPrefix={idPrefix} name="phone" label="Phone" type="tel" values={values} set={set} placeholder="+44 7700 900123" />
        </FormSection>

        <FormSection title="Company">
          <FormRow>
            <SearchBar
              id={`${idPrefix}-company`}
              name="company"
              label="Company"
              value={values.company}
              onChange={(v) => set("company", v)}
              suggestions={suggestions.companies}
              placeholder="Search or type a company"
              hint={suggestions.companies?.length ? "Matches companies already in your list." : undefined}
            />
            <Text
              idPrefix={idPrefix}
              name="website"
              label="Website"
              values={values}
              set={set}
              placeholder="acme.com"
              onBlur={() => values.website && set("website", tidySite(values.website))}
            />
          </FormRow>
          <Text idPrefix={idPrefix} name="industry" label="Industry" values={values} set={set} list={dl("industry")} suggestions={suggestions.industries} placeholder="Software" />
        </FormSection>

        <FormSection title="Where">
          <FormRow>
            <Text idPrefix={idPrefix} name="city" label="City" values={values} set={set} placeholder="London" />
            <Text idPrefix={idPrefix} name="country" label="Country" values={values} set={set} list={dl("country")} suggestions={suggestions.countries} placeholder="United Kingdom" />
          </FormRow>
        </FormSection>

        <FormSection title="How you found them">
          <FormRow>
            <Text idPrefix={idPrefix} name="source" label="Source" values={values} set={set} list={dl("source")} suggestions={suggestions.sources} placeholder="LinkedIn" />
            <TagInput idPrefix={idPrefix} value={values.tags} onChange={(v) => set("tags", v)} suggestions={suggestions.tags} />
          </FormRow>
          <input type="hidden" name="tags" value={values.tags} />
        </FormSection>

        <FormSection title="Notes" description="Optional. Anything worth remembering about them.">
          <div className="field">
            <label htmlFor={`${idPrefix}-notes`} className="sr-only">
              Notes
            </label>
            <textarea id={`${idPrefix}-notes`} name="notes" className="input" rows={4} maxLength={2000} value={values.notes} onChange={(e) => set("notes", e.target.value)} />
          </div>
        </FormSection>
      </div>

      <aside className="form-side" aria-label="How this lead will look">
        <FormSection title="Preview" description="How they'll appear in the list.">
          <LeadPreview values={values} />
        </FormSection>
        {side}
      </aside>
    </div>
  );
}
