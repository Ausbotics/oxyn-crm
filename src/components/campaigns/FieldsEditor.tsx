"use client";

import { useActionState } from "react";
import { addFieldAction, removeFieldAction, updateFieldAction, type ActionState } from "@/app/campaign-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { SubmitButton } from "@/components/SubmitButton";
import { MAX_FIELDS, type CampaignField } from "@/lib/campaigns";

function FieldRow({ campaignId, f }: { campaignId: string; f: CampaignField }) {
  const [state, action] = useActionState<ActionState, FormData>(updateFieldAction.bind(null, campaignId, f.id), {});
  return (
    <li>
      <form action={action} className="cp-field-row" aria-label={`Edit ${f.label}`}>
        <input name="label" className="input" required maxLength={60} defaultValue={f.label} aria-label="Label" />
        <input name="value" className="input" maxLength={500} defaultValue={f.value} aria-label={`Value for ${f.label}`} />
        <SubmitButton className="a-btn a-btn-sm a-btn-ghost" pendingText="…">
          Save
        </SubmitButton>
      </form>
      <form action={removeFieldAction.bind(null, campaignId, f.id)}>
        <ConfirmButton label="Remove" confirmLabel="Sure?" className="a-btn a-btn-sm a-btn-ghost" />
      </form>
      {state.error && (
        <p className="modal-error" role="alert">
          {state.error}
        </p>
      )}
    </li>
  );
}

export function FieldsEditor({ campaignId, fields }: { campaignId: string; fields: CampaignField[] }) {
  const [state, action] = useActionState<ActionState, FormData>(addFieldAction.bind(null, campaignId), {});
  return (
    <div>
      {fields.length > 0 && (
        <ul className="cp-fields cp-fields-edit">
          {fields.map((f) => (
            <FieldRow key={f.id + f.label + f.value} campaignId={campaignId} f={f} />
          ))}
        </ul>
      )}
      {fields.length < MAX_FIELDS ? (
        <form action={action} className="cp-field-row" aria-label="Add a field" key={state.saved ?? 0}>
          <input name="label" className="input" required maxLength={60} placeholder="Enquiry source" aria-label="New field label" />
          <input name="value" className="input" maxLength={500} placeholder="Website" aria-label="New field value" />
          <SubmitButton className="a-btn a-btn-sm" pendingText="Adding…">
            Add field
          </SubmitButton>
        </form>
      ) : (
        <p className="small muted">That is the most fields a campaign can hold.</p>
      )}
      {state.error && (
        <p className="modal-error" role="alert">
          {state.error}
        </p>
      )}
    </div>
  );
}
