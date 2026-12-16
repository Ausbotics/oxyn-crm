"use client";

import { useActionState } from "react";
import { setMyTargetsAction, type ActionState } from "@/app/campaign-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { NumberStepper } from "@/components/NumberStepper";
import { CAMPAIGN_KINDS, KIND_LABEL, MAX_TARGET, type MyTarget } from "@/lib/campaigns";

export function MyTargetsForm({ campaignId, mine }: { campaignId: string; mine: MyTarget[] }) {
  const [state, action] = useActionState<ActionState, FormData>(setMyTargetsAction.bind(null, campaignId), {});
  const cur = new Map(mine.map((m) => [m.kind, m.target]));
  return (
    <form action={action} className="tpl-form" key={state.saved ?? 0}>
      <fieldset className="cp-targets" aria-describedby="mt-hint">
        <legend>Your own targets</legend>
        <p className="hint cp-targets-hint" id="mt-hint">
          Leave blank or set 0 to remove one.
        </p>
        <div className="cp-target-grid">
          {CAMPAIGN_KINDS.map((k) => (
            <div className="cp-target" key={k}>
              <label htmlFor={`mt-${k}`}>{KIND_LABEL[k]}</label>
              <NumberStepper id={`mt-${k}`} name={`t_${k}`} max={MAX_TARGET} defaultValue={cur.get(k) ?? null} />
            </div>
          ))}
        </div>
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
