"use client";

import { useActionState } from "react";
import { updateCompany, type CompanyFormState } from "@/app/company-actions";
import { COMPANY_FIELDS, type CompanyField } from "@/lib/companies";

export function EditCompany({ id, values }: { id: string; values: Record<CompanyField, string | null> }) {
  const [state, action, pending] = useActionState<CompanyFormState, FormData>(updateCompany.bind(null, id), {});
  return (
    <details className="cp-history">
      <summary>Edit company details</summary>
      <form action={action} className="tpl-pad" style={{ display: "grid", gap: 12 }}>
        {COMPANY_FIELDS.map(({ key, label }) => (
          <div className="field" key={key}>
            <label htmlFor={`co-${key}`}>{label}</label>
            {key === "notes" ? (
              <textarea id={`co-${key}`} name={key} className="input" defaultValue={values[key] ?? ""} maxLength={2000} />
            ) : (
              <input id={`co-${key}`} name={key} className="input" defaultValue={values[key] ?? ""} required={key === "name"} />
            )}
          </div>
        ))}
        {state.error && (
          <p className="error" role="alert">
            {state.error}
          </p>
        )}
        {state.saved && !state.error && <p className="muted" role="status">Saved.</p>}
        <div>
          <button type="submit" className="a-btn" disabled={pending}>
            {pending ? "Saving…" : "Save changes"}
          </button>
        </div>
      </form>
    </details>
  );
}
