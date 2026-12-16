"use client";

import { Select } from "@/components/Select";
import { useActionState, useEffect, useState } from "react";
import { inviteMember, type InviteState } from "@/app/team-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { InviteNotice } from "./InviteNotice";
import { CardHead } from "@/components/ui";

export function InviteForm({ canInviteOwner }: { canInviteOwner: boolean }) {
  const [state, action] = useActionState<InviteState, FormData>(inviteMember, {});
  const [hidden, setHidden] = useState<number | undefined>(undefined);
  const [formKey, setFormKey] = useState(0);

  useEffect(() => {
    if (state.link) setFormKey((k) => k + 1);
  }, [state.link, state.at]);

  return (
    <div className="stack-sm">
      {state.link && state.email && hidden !== state.at && <InviteNotice email={state.email} url={state.link} onHide={() => setHidden(state.at)} />}
      <section className="card invite-card" aria-labelledby="invite-title" data-tour="invite-form">
        <CardHead
          id="invite-title"
          title="Invite someone"
          sub="You get a link to send them yourself. OxynCRM never emails anyone for you."
        />
        <form key={formKey} action={action} className="form invite-form">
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
            <Select
              id="invite-role"
              name="role"
              defaultValue="member"
              options={[
                { value: "member", label: "Member", hint: "Sees their own emails and the leaderboard" },
                { value: "admin", label: "Admin", hint: "Can also manage the team" },
                ...(canInviteOwner ? [{ value: "owner", label: "Owner", hint: "Can do everything" }] : []),
              ]}
            />
          </div>
          <SubmitButton className="btn btn-primary" pendingText="Making link…" data-tour="invite-make">
            Make invite link
          </SubmitButton>
        </form>
      </section>
    </div>
  );
}
