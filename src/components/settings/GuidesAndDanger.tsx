"use client";

import { useOptimistic, useState, useTransition } from "react";
import { showGuidesAgain } from "@/app/settings-actions";
import { Notice } from "@/components/ui";
import { authClient } from "@/lib/client/auth-client";

export function GuidesSection() {
  const [done, setDone] = useState(false);
  // Shows "Done" at once. If the save fails, it goes back to not done and says why.
  const [shownDone, showDone] = useOptimistic<boolean, boolean>(done, (_before, next) => next);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const showAgain = () => {
    setError("");
    start(async () => {
      showDone(true);
      try {
        await showGuidesAgain();
        setDone(true);
      } catch {
        setError("We couldn't bring the guides back just now. Please try again.");
      }
    });
  };

  return (
    <section className="card">
      <div className="card-head"><h2>Page guides</h2></div>
      <div className="card-pad form">
        <p className="muted">The short tours that show you around each page. Seen them already? Bring them back any time.</p>
        {shownDone && <Notice kind="ok">Done. The guides will show again as you visit each page.</Notice>}
        {error && <Notice kind="error">{error}</Notice>}
        <div className="actions">
          <button type="button" className="btn" disabled={pending} onClick={showAgain}>
            {pending ? "Working…" : "Show page guides again"}
          </button>
        </div>
      </div>
    </section>
  );
}

export function LeaveOrg({ orgId, orgName, onlyOwner }: { orgId: string; orgName: string; onlyOwner: boolean }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function leave() {
    setBusy(true);
    setError("");
    const { error: err } = await authClient.organization.leave({ organizationId: orgId });
    if (err) {
      setBusy(false);
      setError("We couldn't remove you just now. Please try again.");
      return;
    }
    window.location.href = "/";
  }

  return (
    <section className="card danger-card">
      <div className="card-head"><h2>Leave {orgName}</h2></div>
      <div className="card-pad form">
        {onlyOwner ? (
          <p className="muted">You are the only owner of {orgName}, so you can&apos;t leave it. Make someone else an owner first, from the Team page.</p>
        ) : (
          <>
            <p className="muted">You will lose access to {orgName}&apos;s emails and leads. Your emails there stay with the organization.</p>
            {error && <Notice kind="error">{error}</Notice>}
            <div className="actions">
              {armed ? (
                <>
                  <button type="button" className="btn btn-danger" disabled={busy} onClick={leave}>{busy ? "Leaving…" : "Yes, leave"}</button>
                  <button type="button" className="btn btn-quiet" disabled={busy} onClick={() => setArmed(false)}>Cancel</button>
                </>
              ) : (
                <button type="button" className="btn btn-danger" onClick={() => setArmed(true)}>Leave this organization</button>
              )}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
