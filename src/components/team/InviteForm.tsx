"use client";

import { useActionState, useEffect, useState } from "react";
import { inviteMember, type InviteState } from "@/app/team-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { InviteNotice } from "./InviteNotice";

/** Invite by email and role. The answer is a link to copy and send. */
export function InviteForm({ canInviteOwner }: { canInviteOwner: boolean }) {
  const [state, action] = useActionState<InviteState, FormData>(inviteMember, {});
  const [hidden, setHidden] = useState<number | undefined>(undefined);
  const [formKey, setFormKey] = useState(0);

  // A new link: clear the form for the next person.
  useEffect(() => {
    if (state.link) setFormKey((k) => k + 1);
  }, [state.link, state.at]);

  return (
    <div className="stack-sm">
      {state.link && state.email && hidden !== state.at && <InviteNotice email={state.email} url={state.link} onHide={() => setHidden(state.at)} />}
      <section className="card invite-card" aria-labelledby="invite-title" data-tour="invite-form">
        <div className="card-head">
          <h2 id="invite-title">Invite someone</h2>
        </div>
        <form key={formKey} action={action} className="form invite-form">
          <p className="small muted invite-lead">You&apos;ll get a link to send them. OxynCRM never emails anyone for you.</p>
          {state.error && (
            <div className="notice notice-error invite-error" role="alert">
              {state.error}
            </div>
          )}
          <div className="field" data-tour="invite-email">
            <label htmlFor="invite-email">Their email</label>
            <input
              id="invite-email"
              name="email"
              type="email"
              className="input"
              required
              placeholder="riya@yourcompany.com"
              defaultValue={state.error ? state.email : ""}
              aria-invalid={Boolean(state.error) || undefined}
            />
          </div>
          <div className="field" data-tour="invite-role">
            <label htmlFor="invite-role">They join as</label>
            <select id="invite-role" name="role" className="input" defaultValue="member">
              <option value="member">Member: sees their own emails and the leaderboard</option>
              <option value="admin">Admin: can also manage the team</option>
              {canInviteOwner && <option value="owner">Owner: can do everything</option>}
            </select>
          </div>
          <SubmitButton className="btn btn-primary" pendingText="Making link…" data-tour="invite-make">
            Make invite link
          </SubmitButton>
        </form>
      </section>
    </div>
  );
}
