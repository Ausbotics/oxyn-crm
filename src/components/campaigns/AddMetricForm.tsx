"use client";

import { useActionState } from "react";
import { addMetricAction, updateMetricAction, type ActionState } from "@/app/campaign-actions";
import { SubmitButton } from "@/components/SubmitButton";
import type { CampaignMetric } from "@/lib/campaigns";

export function AddMetricForm({ campaignId, metric }: { campaignId: string; metric?: CampaignMetric }) {
  const [state, action] = useActionState<ActionState, FormData>(metric ? updateMetricAction.bind(null, campaignId, metric.id) : addMetricAction.bind(null, campaignId), {});
  const p = metric ? `am-${metric.id}` : "am";
  return (
    <form action={action} className="tpl-form" key={metric ? undefined : (state.saved ?? 0)}>
      <div className="cp-dates">
        <div className="field">
          <label htmlFor={`${p}-name`}>Tracker name</label>
          <input id={`${p}-name`} name="name" className="input" required maxLength={60} placeholder="LinkedIn followers" defaultValue={metric?.name} />
        </div>
        <div className="field">
          <label htmlFor={`${p}-unit`}>Unit (optional)</label>
          <input id={`${p}-unit`} name="unit" className="input" maxLength={20} placeholder="followers" defaultValue={metric?.unit ?? ""} />
        </div>
        <div className="field">
          <label htmlFor={`${p}-base`}>Starting count (optional)</label>
          <input id={`${p}-base`} name="baseline" type="number" min={0} inputMode="numeric" className="input" placeholder="1200" defaultValue={metric?.baseline ?? undefined} />
        </div>
        <div className="field">
          <label htmlFor={`${p}-target`}>Target (optional)</label>
          <input id={`${p}-target`} name="target" type="number" min={0} inputMode="numeric" className="input" placeholder="2000" defaultValue={metric?.target ?? undefined} />
        </div>
      </div>
      {state.error && (
        <p className="modal-error" role="alert">
          {state.error}
        </p>
      )}
      {metric && state.saved && !state.error && (
        <p className="small muted" role="status">
          Saved.
        </p>
      )}
      <SubmitButton className="a-btn" pendingText={metric ? "Saving…" : "Adding…"}>
        {metric ? "Save tracker" : "Add tracker"}
      </SubmitButton>
    </form>
  );
}
