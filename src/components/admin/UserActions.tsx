"use client";

import { useState, useTransition } from "react";
import { banUser, deleteUserForever, makeResetLinkForUser, prepareViewAs, setPlatformRole } from "@/app/admin/admin-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { PendingLabel } from "@/components/SubmitButton";
import { ResetLinkButton } from "@/components/team/ResetLinkButton";
import { viewAs } from "./viewAs";

/** One person's buttons in the platform console: block, platform role, view the app as them, delete. */
export function UserActions({ id, name, banned, role, isMe, active }: { id: string; name: string; banned: boolean; role: "superadmin" | "user"; isMe: boolean; active: boolean }) {
  const [busy, setBusy] = useState<"" | "ban" | "view" | "role">("");
  const [error, setError] = useState("");
  const [, startTransition] = useTransition();

  if (isMe) return <span className="adm-muted">That&apos;s you</span>;

  const act = (kind: "ban" | "role", fn: () => Promise<{ error?: string }>) => {
    setError("");
    setBusy(kind);
    startTransition(async () => {
      const r = await fn();
      setBusy("");
      if (r.error) setError(r.error);
    });
  };

  const view = async () => {
    setError("");
    setBusy("view");
    const r = await prepareViewAs(id);
    const problem = r.error ?? (await viewAs(id));
    if (problem) {
      setBusy("");
      setError(problem);
    }
  };

  return (
    <div className="adm-acts" data-tour="admin-user-acts">
      <label className="adm-role">
        <span className="sr-only">Platform role of {name}</span>
        <select className="input role-select" value={role} disabled={busy !== ""} onChange={(e) => act("role", () => setPlatformRole(id, e.target.value))}>
          <option value="user">Normal user</option>
          <option value="superadmin">Platform admin</option>
        </select>
      </label>
      <button type="button" className="btn btn-sm" data-tip={banned ? "Lets them sign in again" : "Signs them out everywhere and stops them signing in"} onClick={() => act("ban", () => banUser(id, !banned))} disabled={busy !== ""} aria-busy={busy === "ban" || undefined}>
        <PendingLabel pending={busy === "ban"} pendingText={banned ? "Unblocking…" : "Blocking…"}>
          {banned ? "Unblock" : "Block"}
        </PendingLabel>
      </button>
      {role !== "superadmin" && !banned && active && (
        <button type="button" className="btn btn-sm" onClick={view} disabled={busy !== ""} aria-busy={busy === "view" || undefined} data-tip={`See the app as ${name}`}>
          <PendingLabel pending={busy === "view"} pendingText="Opening…">
            View as
          </PendingLabel>
        </button>
      )}
      {role !== "superadmin" && <ResetLinkButton name={name} make={() => makeResetLinkForUser(id)} label="Reset link" />}
      {role !== "superadmin" && (
        <form
          className="confirm"
          action={async () => {
            setError("");
            const r = await deleteUserForever(id);
            if (r.error) setError(r.error);
          }}
        >
          <ConfirmButton className="btn btn-sm btn-quiet btn-danger" label="Delete" confirmLabel="Delete them and their emails?" pendingText="Deleting…" tip="Removes them and their emails for good" />
        </form>
      )}
      {error && (
        <p className="adm-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
