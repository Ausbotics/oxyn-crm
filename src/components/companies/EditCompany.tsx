"use client";

import { useActionState, useEffect, useState } from "react";
import { updateCompany, type CompanyFormState } from "@/app/company-actions";
import { FormModal, FormRow, FormSection } from "@/components/FormModal";
import type { CompanyField } from "@/lib/companies";

type Values = Record<CompanyField, string | null>;

const pencil = (
  <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4.5 19.5l1-4L16 5a1.9 1.9 0 0 1 2.7 0l.3.3a1.9 1.9 0 0 1 0 2.7L8.5 18.5Z" />
    <path d="M14.5 6.5l3 3" />
  </svg>
);

/** The pencil beside the company name; opens the edit form in a modal, like the lead page. */
export function EditCompany({ id, name, values }: { id: string; name: string; values: Values }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="lq-icon edit-plain" aria-label={`Edit ${name}`} onClick={() => setOpen(true)}>
        {pencil}
      </button>
      {open && <EditDialog id={id} name={name} values={values} onClose={() => setOpen(false)} />}
    </>
  );
}

function Field({ k, label, values, required, placeholder }: { k: CompanyField; label: string; values: Values; required?: boolean; placeholder?: string }) {
  return (
    <div className="field">
      <label htmlFor={`co-${k}`}>
        {label}
        {required && (
          <span className="req" aria-hidden="true">
            {" "}*
          </span>
        )}
      </label>
      <input id={`co-${k}`} name={k} className="input" defaultValue={values[k] ?? ""} required={required} placeholder={placeholder} />
    </div>
  );
}

function EditDialog({ id, name, values, onClose }: { id: string; name: string; values: Values; onClose: () => void }) {
  const [state, action] = useActionState<CompanyFormState, FormData>(updateCompany.bind(null, id), {});
  useEffect(() => {
    if (state.saved && !state.error) onClose();
  }, [state.saved, state.error, onClose]);
  return (
    <FormModal open onClose={onClose} size="full" title={`Edit ${name}`} action={action} submitLabel="Save changes" pendingText="Saving…" error={state.error}>
      {/* Two columns so the whole form fits without scrolling. */}
      <div className="edit-cols">
        <div className="edit-col">
          <FormSection title="Company">
            <FormRow>
              <Field k="name" label="Name" values={values} required />
              <Field k="industry" label="Industry" values={values} placeholder="Medical communications" />
            </FormRow>
            <FormRow>
              <Field k="size" label="Size" values={values} placeholder="11-50" />
              <Field k="phone" label="Phone" values={values} placeholder="+44 20 7946 0000" />
            </FormRow>
          </FormSection>
          <FormSection title="Where">
            <FormRow>
              <Field k="city" label="City" values={values} placeholder="London" />
              <Field k="country" label="Country" values={values} placeholder="United Kingdom" />
            </FormRow>
          </FormSection>
        </div>
        <div className="edit-col">
          <FormSection title="Online">
            <FormRow>
              <Field k="website" label="Website" values={values} placeholder="acme.com" />
              <Field k="domain" label="Domain" values={values} placeholder="acme.com" />
            </FormRow>
            <Field k="linkedin" label="LinkedIn" values={values} placeholder="linkedin.com/company/acme" />
          </FormSection>
          <FormSection title="Notes">
            <div className="field edit-notes">
              <label htmlFor="co-notes" className="sr-only">
                Notes
              </label>
              <textarea id="co-notes" name="notes" className="input" rows={5} defaultValue={values.notes ?? ""} maxLength={2000} />
            </div>
          </FormSection>
        </div>
      </div>
    </FormModal>
  );
}
