"use client";

import { useActionState } from "react";
import { createCampaign, updateCampaign, type CampaignFormState } from "@/app/campaign-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { CAMPAIGN_KINDS, KIND_LABEL, type CampaignRecord } from "@/lib/campaigns";

export function CampaignForm({ campaign }: { campaign?: CampaignRecord }) {
  const [state, action] = useActionState<CampaignFormState, FormData>(campaign ? updateCampaign.bind(null, campaign.id) : createCampaign, {});
  const today = new Date().toLocaleDateString("en-CA");
  const inTwoWeeks = new Date(Date.now() + 13 * 86_400_000).toLocaleDateString("en-CA");
  const p = campaign ? `cp-e-${campaign.id}` : "cp";
  const target = (k: string) => campaign?.targets.find((t) => t.kind === k)?.target;
  return (
    <form action={action} className="tpl-form" key={campaign ? undefined : (state.saved ?? 0)}>
      <div className="field">
        <label htmlFor={`${p}-name`}>Name</label>
        <input id={`${p}-name`} name="name" className="input" required maxLength={80} placeholder="December push" defaultValue={campaign?.name} />
      </div>
      <div className="cp-dates">
        <div className="field">
          <label htmlFor={`${p}-from`}>From</label>
          <input id={`${p}-from`} name="startsOn" type="date" className="input" required defaultValue={campaign?.startsOn ?? today} />
        </div>
        <div className="field">
          <label htmlFor={`${p}-to`}>To</label>
          <input id={`${p}-to`} name="endsOn" type="date" className="input" required defaultValue={campaign?.endsOn ?? inTwoWeeks} />
        </div>
        <div className="field">
          <label htmlFor={`${p}-tag`}>Only leads tagged (optional)</label>
          <input id={`${p}-tag`} name="tag" className="input" maxLength={60} placeholder="saas" defaultValue={campaign?.tag ?? ""} />
        </div>
      </div>
      <fieldset className="cp-targets">
        <legend>Targets for the whole team (leave blank to skip)</legend>
        {CAMPAIGN_KINDS.map((k) => (
          <div className="field" key={k}>
            <label htmlFor={`${p}-t-${k}`}>{KIND_LABEL[k]}</label>
            <input id={`${p}-t-${k}`} name={`t_${k}`} type="number" min={0} max={100000} inputMode="numeric" className="input" placeholder="0" defaultValue={target(k)} />
          </div>
        ))}
      </fieldset>
      {state.error && (
        <p className="modal-error" role="alert">
          {state.error}
        </p>
      )}
      {campaign && state.saved && !state.error && (
        <p className="small muted" role="status">
          Saved.
        </p>
      )}
      <SubmitButton className="a-btn" pendingText="Saving…">
        {campaign ? "Save changes" : "Start campaign"}
      </SubmitButton>
    </form>
  );
}
