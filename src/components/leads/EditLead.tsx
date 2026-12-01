"use client";

import { useActionState, useEffect, useState } from "react";
import { updateLead } from "@/app/lead-actions";
import { FormModal } from "@/components/FormModal";
import type { LeadField, LeadFormState } from "@/lib/leads";
import { LeadFields, useLeadValues, type LeadSuggestions } from "./LeadFields";

type Props = {
  id: string;
  label: string;
  open: boolean;
  details: Partial<Record<LeadField, string | null>>;
  suggestions?: LeadSuggestions;
  /** A line under the title, e.g. who added the lead and when. */
  note?: string;
  /** Show as an item in a lead's "⋯" menu (icon and words) instead of the bare pencil. */
  asItem?: boolean;
};

/** The pencil on a lead's line: change its details. The email can only change while the lead is open. */
export function EditLead(props: Props) {
  const [open, setOpen] = useState(false);
  const pencil = (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4.5 19.5l1-4L16 5a1.9 1.9 0 0 1 2.7 0l.3.3a1.9 1.9 0 0 1 0 2.7L8.5 18.5Z" />
      <path d="M14.5 6.5l3 3" />
    </svg>
  );
  return (
    <>
      {props.asItem ? (
        <button type="button" role="menuitem" className="rm-item" onClick={() => setOpen(true)}>
          {pencil}
          Edit details
        </button>
      ) : (
        <button type="button" className="lq-icon lead-edit" aria-label={`Edit ${props.label}`} data-tip="Edit" onClick={() => setOpen(true)}>
          {pencil}
        </button>
      )}
      {open && <EditDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function EditDialog({ id, label, open, details, suggestions, note, onClose }: Props & { onClose: () => void }) {
  const [state, action] = useActionState<LeadFormState, FormData>(updateLead.bind(null, id), {});
  const { values, set } = useLeadValues(details);
  useEffect(() => {
    if (state.saved) onClose();
  }, [state.saved, onClose]);
  return (
    <FormModal
      open
      onClose={onClose}
      size="full"
      title={`Edit ${label}`}
      description={note}
      action={action}
      submitLabel="Save changes"
      pendingText="Saving…"
      error={state.field ? undefined : state.error}
    >
      <LeadFields idPrefix={`edit-lead-${id}`} state={state} values={values} set={set} suggestions={suggestions} lockEmail={!open} autoFocusEmail={false} />
    </FormModal>
  );
}
