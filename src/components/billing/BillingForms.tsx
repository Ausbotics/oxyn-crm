"use client";

import { useActionState, useState } from "react";
import { cancelPlan, payAnAmount, setPlanUsers, startPlan, switchPlan, type BillingFormState } from "@/app/billing-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { SubmitButton } from "@/components/SubmitButton";
import { usd } from "@/lib/money";

function useNonce() {
  const [nonce] = useState(() => (typeof crypto.randomUUID === "function" ? crypto.randomUUID() : `${Math.random().toString(36).slice(2)}-${Date.now().toString(36)}`));
  return nonce;
}


export function PlanButton({ planId, label, primary = false }: { planId: string; label: string; primary?: boolean }) {
  const [state, action] = useActionState<BillingFormState, FormData>(startPlan.bind(null, planId), {});
  const nonce = useNonce();
  return (
    <form action={action} className="bill-plan-action">
      <input type="hidden" name="nonce" value={nonce} suppressHydrationWarning />
      <SubmitButton className={primary ? "a-btn" : "a-btn a-btn-ghost"} pendingText="Opening Dodo…">
        {label}
      </SubmitButton>
      {state.error && (
        <p className="bill-error" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}

export type PickerPlan = {
  tier: "free" | "team" | "business";
  name: string;
  people: string;
  extra: Record<"month" | "year", string>;
  points: readonly string[];
  /** List prices in cents, shown when Dodo has no product for the period yet. */
  listMinor: Record<"month" | "year", number> | null;
  /** The Dodo product for each billing period, when one is set up. */
  month: { id: string; priceMinor: number } | null;
  year: { id: string; priceMinor: number } | null;
};

/** The three plans with a monthly / yearly switch. Buttons start a checkout, switch a paid plan, or mark the current one. */
export function PlanPicker({
  plans,
  current,
  onFree,
  trialTier,
  canBuy,
  startOn,
}: {
  plans: PickerPlan[];
  current: { tier: string; productId: string } | null;
  onFree: boolean;
  /** The plan being tried for free, if a trial is running. */
  trialTier: string | null;
  canBuy: boolean;
  startOn: "month" | "year";
}) {
  const [period, setPeriod] = useState<"month" | "year">(startOn);
  return (
    <div className="bill-picker">
      <div className="segmented" role="group" aria-label="Billing period">
        <button type="button" aria-pressed={period === "month"} onClick={() => setPeriod("month")}>
          Monthly
        </button>
        <button type="button" aria-pressed={period === "year"} onClick={() => setPeriod("year")}>
          Yearly · 2 months free
        </button>
      </div>
      <ul className="bill-plans">
        {plans.map((p) => {
          const product = p.tier === "free" ? null : p[period];
          const isCurrent = p.tier === "free" ? onFree : Boolean(current && product && current.productId === product.id);
          const sameTierOtherPeriod = Boolean(current && current.tier === p.tier && !isCurrent);
          return (
            <li key={p.tier} className={`bill-plan${isCurrent ? " bill-plan-current" : ""}${p.tier === "team" ? " bill-plan-pick" : ""}`} aria-labelledby={`bill-${p.tier}`}>
              <div className="bill-plan-top">
                <h3 id={`bill-${p.tier}`}>{p.name}</h3>
                {isCurrent ? <span className="bill-chip">Current plan</span> : trialTier === p.tier ? <span className="bill-chip">On trial</span> : null}
              </div>
              <p className="bill-price">
                {p.tier === "free" ? (
                  <>
                    <b>$0</b>
                    <span>forever</span>
                  </>
                ) : product || p.listMinor ? (
                  <>
                    <b>{usd(product?.priceMinor ?? p.listMinor![period])}</b>
                    <span>{period === "year" ? "a year" : "a month"}</span>
                  </>
                ) : null}
              </p>
              <p className="bill-people">
                <b>{p.people}</b>
                <span>{p.extra[period]}</span>
              </p>
              <div className="bill-plan-cta">
                {p.tier === "free" ? (
                  <p className="bill-muted">{onFree ? "No card needed." : current ? "Stop your plan below to move here." : "Where you land when a trial ends."}</p>
                ) : isCurrent ? (
                  <button type="button" className="a-btn a-btn-ghost" disabled>
                    Your plan
                  </button>
                ) : !canBuy || !product ? (
                  <button type="button" className="a-btn a-btn-ghost" disabled>
                    Not available yet
                  </button>
                ) : current ? (
                  <form action={switchPlan.bind(null, product.id)} className="bill-plan-action">
                    <ConfirmButton
                      className="a-btn a-btn-ghost"
                      label={sameTierOtherPeriod ? `Switch to ${period === "year" ? "yearly" : "monthly"}` : `Switch to ${p.name}`}
                      confirmLabel="Press again to switch"
                      pendingText="Switching…"
                    />
                  </form>
                ) : (
                  <PlanButton planId={product.id} label={`Choose ${p.name}`} primary={p.tier === "team"} />
                )}
              </div>
              <ul className="bill-points" aria-label={`What ${p.name} includes`}>
                {p.points.map((pt) => (
                  <li key={pt}>
                    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
                      <path d="m3.5 8.5 3 3 6-7" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** How many people the paid plan has room for. */
export function UsersForm({ total, min, max, perPerson }: { total: number; min: number; max: number; perPerson: string }) {
  const [state, action] = useActionState<BillingFormState, FormData>(setPlanUsers, {});
  return (
    <form action={action} className="bill-users" noValidate>
      <div className="field">
        <label htmlFor="bill-users">Room for</label>
        <div className="bill-users-row">
          <input
            id="bill-users"
            name="users"
            type="number"
            inputMode="numeric"
            className="input"
            defaultValue={total}
            min={min}
            max={max}
            step={1}
            aria-describedby={`bill-users-hint${state.error ? " bill-users-error" : ""}`}
            aria-invalid={state.error ? true : undefined}
          />
          <span className="bill-users-unit">people</span>
          <SubmitButton className="a-btn a-btn-ghost" pendingText="Saving…">
            Save
          </SubmitButton>
        </div>
        {state.error && (
          <span className="error" id="bill-users-error" role="alert">
            {state.error}
          </span>
        )}
        <span className="hint" id="bill-users-hint">
          At least {min}: everyone who has joined. Each person over the plan&apos;s included number is {perPerson}. More starts now; fewer starts on your next billing date.
        </span>
      </div>
    </form>
  );
}

export function CancelPlanForm({ until }: { until: string | null }) {
  return (
    <form action={cancelPlan} className="bill-cancel">
      <ConfirmButton className="link-btn bill-cancel-btn" label="Stop the paid plan" confirmLabel={`Press again to stop${until ? ` after ${until}` : ""}`} pendingText="Stopping…" />
    </form>
  );
}

export function PayOnceForm() {
  const [state, action] = useActionState<BillingFormState, FormData>(payAnAmount, {});
  const nonce = useNonce();
  return (
    <form action={action} className="bill-form" noValidate>
      <input type="hidden" name="nonce" value={nonce} suppressHydrationWarning />
      <div className="bill-form-row">
        <div className="field">
          <label htmlFor="pay-amount">Amount (US dollars)</label>
          <input id="pay-amount" name="amount" type="number" min={1} max={100000} step="0.01" inputMode="decimal" className="input" required placeholder="250" aria-describedby="pay-amount-hint" />
          <span className="hint" id="pay-amount-hint">
            From $1 to $100,000.
          </span>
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
