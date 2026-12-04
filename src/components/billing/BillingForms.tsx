"use client";

import { useActionState } from "react";
import { payAnAmount, startPlan, type BillingFormState } from "@/app/billing-actions";
import { SubmitButton } from "@/components/SubmitButton";

export function PlanButton({ planId, label }: { planId: string; label: string }) {
  const [state, action] = useActionState<BillingFormState, FormData>(startPlan.bind(null, planId) as (s: BillingFormState, f: FormData) => Promise<BillingFormState>, {});
  return (
    <form action={action}>
      <SubmitButton className="a-btn a-btn-sm" pendingText="Opening…">
        {label}
      </SubmitButton>
      {state.error && (
        <p className="modal-error" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function PayOnceForm() {
  const [state, action] = useActionState<BillingFormState, FormData>(payAnAmount, {});
  return (
    <form action={action} className="tpl-form">
      <div className="cp-dates">
        <div className="field">
          <label htmlFor="pay-amount">Amount (₹)</label>
          <input id="pay-amount" name="amount" type="number" min={1} step="0.01" inputMode="decimal" className="input" required placeholder="2500" />
        </div>
        <div className="field">
          <label htmlFor="pay-desc">For (optional)</label>
          <input id="pay-desc" name="description" className="input" maxLength={200} placeholder="Setup fee" />
        </div>
      </div>
      {state.error && (
        <p className="modal-error" role="alert">
          {state.error}
        </p>
      )}
      <SubmitButton className="a-btn" pendingText="Opening…">
        Pay on Dodo
      </SubmitButton>
    </form>
  );
}
