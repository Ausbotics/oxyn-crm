"use client";

import { useActionState } from "react";
import { createCampaign, type CampaignFormState } from "@/app/campaign-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { CAMPAIGN_KINDS, KIND_LABEL } from "@/lib/campaigns";

/** New campaign: a name, the days it runs, an optional tag to count only some leads, and a target for each kind of activity you want. */
export function CampaignForm() {
  const [state, action] = useActionState<CampaignFormState, FormData>(createCampaign, {});
  const today = new Date().toLocaleDateString("en-CA");
  const inTwoWeeks = new Date(Date.now() + 13 * 86_400_000).toLocaleDateString("en-CA");
  return (
    <form action={action} className="tpl-form" key={state.saved ?? 0}>
      <div className="field">
        <label htmlFor="cp-name">Name</label>
        <input id="cp-name" name="name" className="input" required maxLength={80} placeholder="December push" />
      </div>
      <div className="cp-dates">
        <div className="field">
          <label htmlFor="cp-from">From</label>
          <input id="cp-from" name="startsOn" type="date" className="input" required defaultValue={today} />
        </div>
        <div className="field">
          <label htmlFor="cp-to">To</label>
          <input id="cp-to" name="endsOn" type="date" className="input" required defaultValue={inTwoWeeks} />
        </div>
        <div className="field">
          <label htmlFor="cp-tag">Only leads tagged (optional)</label>
          <input id="cp-tag" name="tag" className="input" maxLength={60} placeholder="saas" />
        </div>
      </div>
      <fieldset className="cp-targets">
        <legend>Targets for the whole team (leave blank to skip)</legend>
        {CAMPAIGN_KINDS.map((k) => (
          <div className="field" key={k}>
            <label htmlFor={`cp-t-${k}`}>{KIND_LABEL[k]}</label>
            <input id={`cp-t-${k}`} name={`t_${k}`} type="number" min={0} max={100000} inputMode="numeric" className="input" placeholder="0" />
          </div>
        ))}
      </fieldset>
      {state.error && (
        <p className="modal-error" role="alert">
          {state.error}
        </p>
      )}
      <SubmitButton className="a-btn" pendingText="Saving…">
        Start campaign
      </SubmitButton>
    </form>
  );
}
