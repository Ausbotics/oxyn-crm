"use client";

import { useActionState, useState } from "react";
import { deleteOrganization, type OrgFormState } from "@/app/organization-actions";
import { SubmitButton } from "@/components/SubmitButton";

/** The danger zone: the owner deletes the organization after typing its name. */
export function DeleteOrg({ name }: { name: string }) {
  const [state, action] = useActionState<OrgFormState, FormData>(deleteOrganization, {});
  const [typed, setTyped] = useState("");
  const ready = typed.trim() === name;
  return (
    <section className="card danger-card" aria-labelledby="danger-title">
      <div className="card-head">
        <h2 id="danger-title">Delete this organization</h2>
      </div>
      <form action={action} className="form card-pad">
        <p className="small muted">
          This removes {name} for everyone: its people lose access, and every email and lead in it is deleted. It can&apos;t be undone.
          People keep their accounts and any other organizations they&apos;re in.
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
          <input id="delete-confirm" name="confirm" className="input" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
        </div>
        <div className="actions">
          <SubmitButton className="btn btn-danger-solid" pendingText="Deleting…" disabled={!ready}>
            Delete organization
          </SubmitButton>
        </div>
      </form>
    </section>
  );
}
