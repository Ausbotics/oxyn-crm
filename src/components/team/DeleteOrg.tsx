"use client";

import { useActionState, useState } from "react";
import { deleteOrganization, type OrgFormState } from "@/app/organization-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { CardHead } from "@/components/ui";

export function DeleteOrg({ name }: { name: string }) {
  const [state, action] = useActionState<OrgFormState, FormData>(deleteOrganization, {});
  const [typed, setTyped] = useState("");
  const ready = typed.trim() === name;
  return (
    <section className="card danger-card" aria-labelledby="danger-title">
      <CardHead id="danger-title" title="Delete this organization" tone="danger" sub="Permanent. It can't be undone." />
      <form action={action}>
        <div className="os-body">
          <p className="hint">
            This removes <b className="danger-name">{name}</b> for everyone: its people lose access, and every email and lead in it is deleted. People keep their
            accounts and any other organizations they&apos;re in.
          </p>
          {state.error && (
            <div className="notice notice-error" role="alert">
              {state.error}
            </div>
          )}
          <div className="field">
            <label htmlFor="delete-confirm">
              Type <b className="danger-name">{name}</b> to confirm
            </label>
            <input id="delete-confirm" name="confirm" className="input" autoComplete="off" spellCheck={false} value={typed} onChange={(e) => setTyped(e.target.value)} />
          </div>
        </div>
        <div className="os-foot">
          <span className="hint">{ready ? "Ready to delete." : "The button unlocks when the name matches."}</span>
          <SubmitButton className="btn btn-danger-solid" pendingText="Deleting…" disabled={!ready}>
            Delete organization
          </SubmitButton>
        </div>
      </form>
    </section>
  );
}
