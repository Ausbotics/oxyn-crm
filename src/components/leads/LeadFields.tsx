"use client";

import { useId, useState, type ReactNode } from "react";
import { FormRow, FormSection } from "@/components/FormModal";
import { SearchBar } from "@/components/SearchBar";
import { isEmail } from "@/lib/format";
import type { LeadField, LeadFormState } from "@/lib/leads";
import { nameFromEmail, tidySite } from "./lead-format";
import { LeadPreview } from "./LeadPreview";
import { LeadText as Text } from "./LeadText";
import { TagInput } from "./TagInput";
import type { LeadSuggestions, LeadValues } from "./use-lead-values";

export { useLeadValues } from "./use-lead-values";
export type { LeadSuggestions, LeadValues } from "./use-lead-values";

export function LeadFields({
  idPrefix,
  state,
  values,
  set,
  suggestions = {},
  lockEmail = false,
  autoFocusEmail = true,
  side,
  layout = "preview",
}: {
  idPrefix: string;
  state: LeadFormState;
  values: LeadValues;
  set: (k: LeadField, v: string) => void;
  suggestions?: LeadSuggestions;
  lockEmail?: boolean;
  autoFocusEmail?: boolean;
  side?: ReactNode;
  /** preview: the fields beside a live preview (adding a lead). split: the fields in two columns, no preview (editing). */
  layout?: "preview" | "split";
}) {
  const uid = useId();
  const dl = (n: string) => `${uid}-${n}`;
  const [blurred, setBlurred] = useState(false);
  const email = values.email.trim();
  const mine = !email ? "Enter their email address." : !isEmail(email) ? "That email address doesn't look right. It should look like priya@acme.com." : undefined;
  const fromServer = state.field === "email" && state.values?.email === email.toLowerCase() ? state.error : undefined;
  const emailError = fromServer ?? (blurred && email ? mine : undefined);
  const guess = values.name.trim() ? "" : nameFromEmail(email);

  const whoSection = (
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
      <FormRow>
        <Text idPrefix={idPrefix} name="phone" label="Phone" type="tel" values={values} set={set} placeholder="+44 7700 900123" />
        <Text idPrefix={idPrefix} name="linkedin" label="LinkedIn" values={values} set={set} placeholder="linkedin.com/in/priya-sharma" />
      </FormRow>
    </FormSection>
  );
  const companySection = (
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
  );
  const whereSection = (
    <FormSection title="Where">
      <FormRow>
        <Text idPrefix={idPrefix} name="city" label="City" values={values} set={set} placeholder="London" />
        <Text idPrefix={idPrefix} name="country" label="Country" values={values} set={set} list={dl("country")} suggestions={suggestions.countries} placeholder="United Kingdom" />
      </FormRow>
    </FormSection>
  );
  const howSection = (
    <FormSection title="How you found them">
      <FormRow>
        <Text idPrefix={idPrefix} name="source" label="Source" values={values} set={set} list={dl("source")} suggestions={suggestions.sources} placeholder="LinkedIn" />
        <TagInput idPrefix={idPrefix} value={values.tags} onChange={(v) => set("tags", v)} suggestions={suggestions.tags} />
      </FormRow>
      <input type="hidden" name="tags" value={values.tags} />
    </FormSection>
  );

  if (layout === "split") {
    return (
      <div className="edit-cols">
        <div className="edit-col">
          {whoSection}
          {companySection}
        </div>
        <div className="edit-col">
          {whereSection}
          {howSection}
          <FormSection title="Notes">
            <div className="field edit-notes">
              <label htmlFor={`${idPrefix}-notes`} className="sr-only">
                Notes
              </label>
              <textarea id={`${idPrefix}-notes`} name="notes" className="input" rows={4} maxLength={2000} value={values.notes} onChange={(e) => set("notes", e.target.value)} />
            </div>
          </FormSection>
        </div>
      </div>
    );
  }

  return (
    <div className="form-cols">
      <div className="form-main">
        {whoSection}
        {companySection}
        {whereSection}
        {howSection}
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
