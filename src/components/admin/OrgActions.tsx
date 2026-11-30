"use client";

import { useState, useTransition } from "react";
import { deleteOrganizationForever, prepareOpenAsOwner, suspendOrganization } from "@/app/admin/admin-actions";
import { FormModal } from "@/components/FormModal";
import { PendingLabel } from "@/components/SubmitButton";
import { viewAs } from "./viewAs";

/** One organization's buttons in the platform console: pause, open as its owner, delete. */
export function OrgActions({ id, name, suspended }: { id: string; name: string; suspended: boolean }) {
  const [busy, setBusy] = useState<"" | "suspend" | "open">("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [, startTransition] = useTransition();

  const toggle = () => {
    setError("");
    setBusy("suspend");
    startTransition(async () => {
      const r = await suspendOrganization(id, !suspended);
      setBusy("");
      if (r.error) setError(r.error);
    });
  };

  const open = async () => {
    setError("");
    setBusy("open");
    const r = await prepareOpenAsOwner(id);
    if (r.error || !r.userId) {
      setBusy("");
      setError(r.error ?? "Couldn't open it just now.");
      return;
    }
    const problem = await viewAs(r.userId, id);
    if (problem) {
      setBusy("");
      setError(problem);
    }
  };

  return (
    <div className="adm-acts" data-tour="admin-org-acts">
      <button type="button" className="btn btn-sm" data-tip={suspended ? "Lets its people use it again" : "Stops its people using it. Nothing is deleted"} onClick={toggle} disabled={busy !== ""} aria-busy={busy === "suspend" || undefined}>
        <PendingLabel pending={busy === "suspend"} pendingText={suspended ? "Turning on…" : "Pausing…"}>
          {suspended ? "Turn on" : "Pause"}
        </PendingLabel>
      </button>
      <button
        type="button"
        className="btn btn-sm"
        onClick={open}
        disabled={busy !== "" || suspended}
        aria-busy={busy === "open" || undefined}
        data-tip={suspended ? "Turn it on first" : `See the app as the owner of ${name}`}
      >
        <PendingLabel pending={busy === "open"} pendingText="Opening…">
          Open as owner
        </PendingLabel>
      </button>
      <button type="button" className="btn btn-sm btn-quiet btn-danger" data-tip="Removes the organization for good. Asks you to confirm" onClick={() => { setDeleteError(""); setDeleting(true); }}>
        Delete
      </button>
      {error && (
        <p className="adm-error" role="alert">
          {error}
        </p>
      )}
      {deleting && (
        <FormModal
          open
          onClose={() => setDeleting(false)}
          title={`Delete ${name}?`}
          description="Every email and lead in it is deleted, and its people lose access. Their accounts stay. This can't be undone."
          submitLabel="Delete for good"
          pendingText="Deleting…"
          error={deleteError}
          action={async (form) => {
            const r = await deleteOrganizationForever(id, String(form.get("confirm") ?? ""));
            if (r.error) setDeleteError(r.error);
            else setDeleting(false);
          }}
        >
          <div className="form">
            <div className="field">
              <label htmlFor={`del-${id}`}>
                Type <b>{name}</b> to confirm
              </label>
              <input id={`del-${id}`} name="confirm" className="input" autoComplete="off" required />
            </div>
          </div>
        </FormModal>
      )}
    </div>
  );
}
