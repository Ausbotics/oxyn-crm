"use client";

import { useActionState } from "react";
import { setMyTargetsAction, type ActionState } from "@/app/campaign-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { CAMPAIGN_KINDS, KIND_LABEL, type MyTarget } from "@/lib/campaigns";

export function MyTargetsForm({ campaignId, mine }: { campaignId: string; mine: MyTarget[] }) {
  const [state, action] = useActionState<ActionState, FormData>(setMyTargetsAction.bind(null, campaignId), {});
  const cur = new Map(mine.map((m) => [m.kind, m.target]));
  return (
    <form action={action} className="tpl-form" key={state.saved ?? 0}>
      <fieldset className="cp-targets">
        <legend>Your own targets (blank or 0 removes one)</legend>
        {CAMPAIGN_KINDS.map((k) => (
          <div className="field" key={k}>
            <label htmlFor={`mt-${k}`}>{KIND_LABEL[k]}</label>
            <input id={`mt-${k}`} name={`t_${k}`} type="number" min={0} max={100000} inputMode="numeric" className="input" placeholder="0" defaultValue={cur.get(k) ?? ""} />
          </div>
        ))}
      </fieldset>
      {state.error && (
        <p className="modal-error" role="alert">
          {state.error}
        </p>
      )}
      {!state.error && state.saved ? (
        <p className="small muted" role="status">
          Saved.
        </p>
      ) : null}
      <SubmitButton className="a-btn" pendingText="Saving…">
        Save my targets
      </SubmitButton>
    </form>
  );
}
