"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { banUser, deleteUserForever, makeResetLinkForUser, prepareViewAs, setPlatformRole } from "@/app/admin/admin-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { PendingLabel } from "@/components/SubmitButton";
import { ResetLinkButton } from "@/components/team/ResetLinkButton";
import { viewAs } from "./viewAs";

const FAILED = "Something went wrong just now. Please try again.";

type PlatformRole = "superadmin" | "user";

/** One person's buttons in the platform console: block, platform role, view the app as them, delete. */
export function UserActions({ id, name, banned, role, isMe, active }: { id: string; name: string; banned: boolean; role: PlatformRole; isMe: boolean; active: boolean }) {
  const [busy, setBusy] = useState<"" | "ban" | "view" | "role">("");
  const [error, setError] = useState("");
  const [, startTransition] = useTransition();
  // The role shows the choice straight away and goes back by itself if the server says no.
  const [shownRole, showRole] = useOptimistic<PlatformRole, PlatformRole>(role, (_before, next) => next);
  // A role picked in the box, waiting for "Yes" (it is not saved yet).
  const [asking, setAsking] = useState<PlatformRole | null>(null);
  const roleBox = useRef<HTMLSelectElement>(null);

  if (isMe) return <span className="adm-muted">That&apos;s you</span>;

  const act = (kind: "ban" | "role", fn: () => Promise<{ error?: string }>, show?: () => void) => {
    setError("");
    setBusy(kind);
    startTransition(async () => {
      show?.();
      try {
        const r = await fn();
        if (r.error) setError(r.error);
      } catch {
        setError(FAILED);
      } finally {
        setBusy("");
      }
    });
  };

  const view = async () => {
    setError("");
    setBusy("view");
    try {
      const r = await prepareViewAs(id);
      const problem = r.error ?? (await viewAs(id));
      if (problem) {
        setBusy("");
        setError(problem);
      }
    } catch {
      setBusy("");
      setError(FAILED);
    }
  };

  const pickRole = (next: PlatformRole) => {
    // Picking the role they already have just closes the question.
    setAsking(next === shownRole ? null : next);
  };

  const confirmRole = () => {
    const next = asking;
    setAsking(null);
    if (!next) return;
    act("role", () => setPlatformRole(id, next), () => showRole(next));
  };

  const cancelRole = () => {
    setAsking(null);
    roleBox.current?.focus();
  };

  return (
    <div className="adm-acts" data-tour="admin-user-acts">
      <label className="adm-role">
        <span className="sr-only">Platform role of {name}</span>
        <select ref={roleBox} className="input role-select" value={asking ?? shownRole} disabled={busy !== ""} onChange={(e) => pickRole(e.target.value as PlatformRole)}>
          <option value="user">Normal user</option>
          <option value="superadmin">Platform admin</option>
        </select>
      </label>
      {banned ? (
        <button type="button" className="btn btn-sm" data-tip="Lets them sign in again" onClick={() => act("ban", () => banUser(id, false))} disabled={busy !== ""} aria-busy={busy === "ban" || undefined}>
          <PendingLabel pending={busy === "ban"} pendingText="Unblocking…">
            Unblock
          </PendingLabel>
        </button>
      ) : (
        <form
          className="confirm"
          action={async () => {
            setError("");
            setBusy("ban");
            try {
              const r = await banUser(id, true);
              if (r.error) setError(r.error);
            } catch {
              setError(FAILED);
            } finally {
              setBusy("");
            }
          }}
        >
          <ConfirmButton className="btn btn-sm" label="Block" confirmLabel="Block them and sign them out?" pendingText="Blocking…" tip="Signs them out everywhere and stops them signing in" />
        </form>
      )}
      {role !== "superadmin" && !banned && active && (
        <button type="button" className="btn btn-sm" onClick={view} disabled={busy !== ""} aria-busy={busy === "view" || undefined} data-tip={`See the app as ${name}`}>
          <PendingLabel pending={busy === "view"} pendingText="Opening…">
            View as
          </PendingLabel>
        </button>
      )}
      {role !== "superadmin" && <ResetLinkButton name={name} make={() => makeResetLinkForUser(id)} />}
      {role !== "superadmin" && (
        <form
          className="confirm"
          action={async () => {
            setError("");
            try {
              const r = await deleteUserForever(id);
              if (r.error) setError(r.error);
            } catch {
              setError(FAILED);
            }
          }}
        >
          <ConfirmButton className="btn btn-sm btn-quiet btn-danger" label="Delete" confirmLabel="Delete them and their emails?" pendingText="Deleting…" tip="Removes them and their emails for good" />
        </form>
      )}
      {asking && (
        <div className="adm-confirm" role="group" aria-label={`Confirm the platform role change for ${name}`}>
          <p role="alert">
            {asking === "superadmin"
              ? `Make ${name} a platform admin? They'll be able to see every organization and person.`
              : `Take platform admin away from ${name}?`}
          </p>
          <button type="button" className="btn btn-sm" data-armed="" onClick={confirmRole}>
            {asking === "superadmin" ? "Yes, make admin" : "Yes, remove admin"}
          </button>
          <button type="button" className="btn btn-sm btn-quiet" onClick={cancelRole}>
            Keep as is
          </button>
        </div>
      )}
      {error && (
        <p className="adm-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
