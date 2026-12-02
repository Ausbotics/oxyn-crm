"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { addLead } from "@/app/lead-actions";
import { FormModal } from "@/components/FormModal";
import { PendingLabel } from "@/components/SubmitButton";
import type { LeadFormState } from "@/lib/leads";
import { LeadFields, useLeadValues, type LeadSuggestions } from "./LeadFields";
import { useLeadTools } from "./tools-context";

/** "Add lead": a pop-up to type one lead in by hand. Pass earlier answers so the team spells things the same way. */
export function AddLead({ className = "a-btn", suggestions, label = "Add lead" }: { className?: string; suggestions?: LeadSuggestions; label?: string }) {
  const [open, setOpen] = useState(false);
  const tools = useLeadTools(); // inside the Leads page the pop-up lives in LeadToolsProvider
  return (
    <>
      <button type="button" className={`a-btn ${className.replace(/^a-btn\s*/, "")}`.trim()} onClick={() => (tools ? tools.open("add") : setOpen(true))}>
        {label}
      </button>
      {open && <AddDialog suggestions={suggestions} onClose={() => setOpen(false)} />}
    </>
  );
}

/** "Save and add another": off while the form is saving, so a double click can't add the same lead twice. */
function AddAnotherButton({ againField }: { againField: React.RefObject<HTMLInputElement | null> }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="button"
      className="a-btn a-btn-ghost"
      disabled={pending}
      aria-busy={pending || undefined}
      onClick={(e) => {
        if (againField.current) againField.current.value = "1";
        e.currentTarget.form?.requestSubmit();
      }}
    >
      <PendingLabel pending={pending} pendingText="Saving…">
        Save and add another
      </PendingLabel>
    </button>
  );
}

export function AddDialog({ onClose, suggestions }: { onClose: () => void; suggestions?: LeadSuggestions }) {
  const [state, action] = useActionState<LeadFormState, FormData>(addLead, {});
  const { values, set, reset } = useLeadValues();
  const [round, setRound] = useState(0); // a new number starts the form afresh (and puts the cursor in Email)
  const [saved, setSaved] = useState("");
  const again = useRef(false);
  const againField = useRef<HTMLInputElement>(null);
  const done = useRef<number | undefined>(undefined);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!state.saved || done.current === state.saved) return;
    done.current = state.saved;
    if (!again.current) return onClose();
    setSaved(`Saved ${values.name.trim() || values.email.trim()}`);
    reset(["source", "tags"]); // source and tags usually stay the same for a batch
    setRound((n) => n + 1);
    setTimeout(() => body.current?.querySelector<HTMLInputElement>('input[type="email"]')?.focus(), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.saved]);

  const edit = (k: Parameters<typeof set>[0], v: string) => {
    if (saved) setSaved("");
    set(k, v);
  };

  return (
    <FormModal
      open
      onClose={onClose}
      size="full"
      title="Add a lead"
      description="Only the email is needed. The rest helps your team pick who to write to."
      action={action}
      onSubmit={(e) => {
        const form = e.currentTarget;
        again.current = againField.current?.value === "1";
        if (againField.current) againField.current.value = "";
        void form;
      }}
      submitLabel="Add lead"
      pendingText="Adding…"
      error={state.field ? undefined : state.error}
      note={saved || undefined}
    >
      <div ref={body} key={round} data-tour="lead-add-fields">
        <input type="hidden" name="again" ref={againField} defaultValue="" />
        <LeadFields
          idPrefix="add-lead"
          state={state}
          values={values}
          set={edit}
          suggestions={suggestions}
          side={
            <div className="lf-again" data-tour="lead-add-another">
              <AddAnotherButton againField={againField} />
              <p className="lf-note">Keeps the source and tags, so you can add a batch from the same place.</p>
            </div>
          }
        />
      </div>
    </FormModal>
  );
}
