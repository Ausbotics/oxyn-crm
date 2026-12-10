"use client";

import { useActionState } from "react";
import { addMetricAction, type ActionState } from "@/app/campaign-actions";
import { SubmitButton } from "@/components/SubmitButton";

export function AddMetricForm({ campaignId }: { campaignId: string }) {
  const [state, action] = useActionState<ActionState, FormData>(addMetricAction.bind(null, campaignId), {});
  return (
    <form action={action} className="tpl-form" key={state.saved ?? 0}>
      <div className="cp-dates">
        <div className="field">
          <label htmlFor="am-name">Tracker name</label>
          <input id="am-name" name="name" className="input" required maxLength={60} placeholder="LinkedIn followers" />
        </div>
        <div className="field">
          <label htmlFor="am-unit">Unit (optional)</label>
          <input id="am-unit" name="unit" className="input" maxLength={20} placeholder="followers" />
        </div>
        <div className="field">
          <label htmlFor="am-base">Starting count (optional)</label>
          <input id="am-base" name="baseline" type="number" min={0} inputMode="numeric" className="input" placeholder="1200" />
        </div>
        <div className="field">
          <label htmlFor="am-target">Target (optional)</label>
          <input id="am-target" name="target" type="number" min={0} inputMode="numeric" className="input" placeholder="2000" />
        </div>
      </div>
      {state.error && (
        <p className="modal-error" role="alert">
          {state.error}
        </p>
      )}
      <SubmitButton className="a-btn" pendingText="Adding…">
        Add tracker
      </SubmitButton>
    </form>
  );
}
