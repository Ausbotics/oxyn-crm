"use client";

import { useActionState } from "react";
import { logMetricAction, type ActionState } from "@/app/campaign-actions";
import { SubmitButton } from "@/components/SubmitButton";

export function MetricLogForm({ campaignId, metricId, today, name }: { campaignId: string; metricId: string; today: string; name: string }) {
  const [state, action] = useActionState<ActionState, FormData>(logMetricAction.bind(null, campaignId, metricId), {});
  return (
    <form action={action} className="cp-log" aria-label={`Log ${name}`} key={state.saved ?? 0}>
      <div className="field">
        <label htmlFor={`ml-d-${metricId}`}>Date</label>
        <input id={`ml-d-${metricId}`} name="day" type="date" className="input" required defaultValue={today} max={today} />
      </div>
      <div className="field">
        <label htmlFor={`ml-v-${metricId}`}>Count</label>
        <input id={`ml-v-${metricId}`} name="value" type="number" min={0} max={100000000} inputMode="numeric" className="input" required placeholder="e.g. 1240" />
      </div>
      <SubmitButton className="a-btn a-btn-sm" pendingText="Saving…">
        Log
      </SubmitButton>
      {state.error && (
        <p className="modal-error cp-log-msg" role="alert">
          {state.error}
        </p>
      )}
      {!state.error && state.saved ? (
        <p className="small muted cp-log-msg" role="status">
          Saved.
        </p>
      ) : null}
    </form>
  );
}
