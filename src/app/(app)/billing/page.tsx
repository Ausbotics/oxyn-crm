import { notFound } from "next/navigation";
import {
  CancelPlanForm,
  PayOnceForm,
  PlanPicker,
  UsersForm,
  type PickerPlan,
} from "@/components/billing/BillingForms";
import { usd } from "@/lib/money";
import { CardHead, Notice, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import {
  PLAN_POINTS,
  PLANS,
  PRICES,
  tierOfProduct,
} from "@/server/plans/plans";
import { ctxOf, service } from "@/server/services/base";
import { BillingService } from "@/server/services/billing.service";
import "@/app/styles/billing.css";

const STATUS: Record<string, string> = {
  requires_action: "Waiting for payment",
  processing: "Processing",
  authorized: "Held",
  succeeded: "Paid",
  failed: "Failed",
  canceled: "Canceled",
  incomplete: "Waiting for payment",
  trialing: "Trial",
  active: "Active",
  past_due: "Payment due",
  paused: "Paused",
};

const day = (d: Date) =>
  d.toLocaleDateString("en-US", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const MAX_EXTRA = 500;

function daysLeft(until: Date, now = Date.now()): number {
  return Math.max(0, Math.ceil((until.getTime() - now) / 86_400_000));
}

function Meter({
  used,
  of,
  label,
}: {
  used: number;
  of: number;
  label: string;
}) {
  const share = of > 0 ? Math.min(1, used / of) : 1;
  const full = used >= of;
  return (
    <div className="bill-meter">
      <div className="bill-meter-text">
        <span>{label}</span>
        <b>
          {used.toLocaleString("en-US")} of {of.toLocaleString("en-US")}
        </b>
      </div>
      <div
        className={
          full ? "bill-meter-track bill-meter-full" : "bill-meter-track"
        }
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={of}
        aria-valuenow={used}
      >
        <i style={{ width: `${Math.round(share * 100)}%` }} />
      </div>
    </div>
  );
}

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ done?: string; problem?: string }>;
}) {
  const user = await requireUser();
  const view = await (await service(BillingService)).view(ctxOf(user));
  if (!view) notFound();
  const { done, problem } = await searchParams;
  const { plan, current } = view;

  // Each plan's Dodo products, by billing period, read from the offered products.
  const product = (tier: "team" | "business", interval: "month" | "year") => {
    const p = view.plans.find(
      (x) => tierOfProduct(x.id) === tier && x.interval === interval,
    );
    return p && p.price.currency === "USD"
      ? { id: p.id as string, priceMinor: p.price.amountMinor }
      : null;
  };
  const extra = (tier: "team" | "business") => ({
    month: `then ${usd(PRICES[tier].extraUserMonthly * 100)} a month for each extra person`,
    year: `then ${usd(PRICES[tier].extraUserYearly * 100)} a year for each extra person`,
  });
  const list = (tier: "team" | "business") => ({
    month: PRICES[tier].monthly * 100,
    year: PRICES[tier].yearly * 100,
  });
  const picker: PickerPlan[] = [
    {
      tier: "free",
      name: PLANS.free.name,
      people: `Up to ${PLANS.free.includedUsers} people`,
      extra: { month: "No extra people", year: "No extra people" },
      points: PLAN_POINTS.free,
      listMinor: null,
      month: null,
      year: null,
    },
    {
      tier: "team",
      name: PLANS.team.name,
      people: `${PLANS.team.includedUsers} people included`,
      extra: extra("team"),
      points: PLAN_POINTS.team,
      listMinor: list("team"),
      month: product("team", "month"),
      year: product("team", "year"),
    },
    {
      tier: "business",
      name: PLANS.business.name,
      people: `${PLANS.business.includedUsers} people included`,
      extra: extra("business"),
      points: PLAN_POINTS.business,
      listMinor: list("business"),
      month: product("business", "month"),
      year: product("business", "year"),
    },
  ];

  const trialLeft = plan.trialEndsAt ? daysLeft(plan.trialEndsAt) : null;
  const sourceWord =
    plan.source === "trial"
      ? "Free trial"
      : plan.source === "paid"
        ? current?.interval === "year"
          ? "Paid yearly"
          : "Paid monthly"
        : "Free plan";
  const canExtra = current?.interval
    ? view.extraUsersFor[current.interval]
    : false;
  const perPerson = current
    ? current.interval === "year"
      ? `${usd(PRICES[current.tier].extraUserYearly * 100)} a year`
      : `${usd(PRICES[current.tier].extraUserMonthly * 100)} a month`
    : "";

  return (
    <main className="main bill">
      <PageHead
        title="Billing"
        sub="Your plan, the people it covers, and payments. You pay on Dodo's own page, so no card details touch this app."
      />

      {done && <Notice kind="ok">{done}</Notice>}
      {problem && <Notice kind="error">{problem}</Notice>}
      {view.testMode && (
        <Notice kind="info">Test mode: no real money moves.</Notice>
      )}

      {plan.source === "trial" && trialLeft !== null && plan.trialEndsAt && (
        <div
          className={
            trialLeft <= 2 ? "bill-trial bill-trial-soon" : "bill-trial"
          }
          role="status"
        >
          <div className="bill-trial-text">
            <b>
              {trialLeft === 0
                ? "Your Business trial ends today."
                : `Your Business trial ends in ${trialLeft} ${trialLeft === 1 ? "day" : "days"}, on ${day(plan.trialEndsAt)}.`}
            </b>
            <span>
              Choose a plan below to keep the paid features. Otherwise the
              organization moves to Free. Nothing is deleted.
            </span>
          </div>
          <a className="a-btn a-btn-sm a-btn-ghost" href="#plans">
            See plans
          </a>
        </div>
      )}

      <section className="card" aria-labelledby="bill-now">
        <div className="card-head">
          <h2 id="bill-now">Your plan</h2>
          <span className="bill-chip">{sourceWord}</span>
        </div>
        <div className="bill-now">
          <div className="bill-now-plan">
            <p className="bill-now-name">{plan.name}</p>
            <p className="bill-muted">
              {plan.source === "paid" && current?.renewsOn
                ? current.endsAtPeriodEnd
                  ? `Stops on ${day(current.renewsOn)}, then moves to Free.`
                  : `Renews on ${day(current.renewsOn)}.`
                : plan.source === "paid" && current?.status === "past_due"
                  ? "The last payment didn't go through. Dodo is trying again."
                  : plan.source === "trial"
                    ? "Everything in Business, free while the trial runs."
                    : "Free for up to 3 people and 250 leads."}
            </p>
          </div>
          <div className="bill-now-meters">
            <Meter used={view.members} of={plan.userLimit} label="People" />
            {plan.leadLimit !== null && view.leads !== null && (
              <Meter used={view.leads} of={plan.leadLimit} label="Leads" />
            )}
          </div>
        </div>
        {plan.source === "paid" && current && (
          <div className="bill-now-manage">
            {canExtra ? (
              <UsersForm
                total={plan.userLimit}
                min={Math.max(view.members, PLANS[current.tier].includedUsers)}
                max={PLANS[current.tier].includedUsers + MAX_EXTRA}
                perPerson={perPerson}
              />
            ) : (
              <p className="bill-muted">
                Extra people aren&apos;t on sale yet. Your plan has room for{" "}
                {plan.userLimit}.
              </p>
            )}
            {!current.endsAtPeriodEnd && (
              <CancelPlanForm
                until={current.renewsOn ? day(current.renewsOn) : null}
              />
            )}
          </div>
        )}
      </section>

      <section className="card" id="plans" aria-labelledby="bill-plans">
        <CardHead
          title="Plans"
          aside="Prices in US dollars, for the whole organization"
        />
        <div className="bill-pad">
          {!view.configured && (
            <p className="bill-muted bill-gap">
              Payments aren&apos;t set up yet, so plans can&apos;t be bought
              here. The prices below are what they&apos;ll cost.
            </p>
          )}
          {view.plansError && (
            <p className="bill-error bill-gap">{view.plansError}</p>
          )}
          <PlanPicker
            plans={picker}
            current={
              current
                ? { tier: current.tier, productId: current.productId }
                : null
            }
            onFree={plan.source === "free"}
            trialTier={plan.source === "trial" ? plan.tier : null}
            canBuy={view.configured && !view.plansError}
            startOn={current?.interval ?? "month"}
          />
        </div>
      </section>

      {view.canPayOnce && (
        <section className="card" aria-label="Pay an amount">
          <CardHead title="Pay an amount" aside="One-off" />
          <div className="bill-pad">
            <PayOnceForm />
          </div>
        </section>
      )}

      <section className="card" aria-labelledby="bill-payments">
        <div className="card-head">
          <h2 id="bill-payments">Payments</h2>
          <span className="aside">{view.payments.length}</span>
        </div>
        <div className="bill-pad">
          {view.payments.length === 0 ? (
            <p className="bill-muted">
              No payments yet. Each payment shows here once Dodo confirms it.
            </p>
          ) : (
            <ul className="bill-list">
              {view.payments.map((p) => (
                <li key={p.id}>
                  <span>
                    <strong className="bill-num">
                      {usd(p.amount.amountMinor)}
                    </strong>
                    <span className="small muted">
                      {" "}
                      · {STATUS[p.status] ?? p.status}
                      {p.refunded.amountMinor > 0
                        ? ` · ${usd(p.refunded.amountMinor)} refunded`
                        : ""}
                      {p.description ? ` · ${p.description}` : ""} ·{" "}
                      {day(p.createdAt)}
                    </span>
                  </span>
                  {p.status === "requires_action" && p.actionUrl && (
                    <a
                      className="a-btn a-btn-sm a-btn-ghost"
                      href={p.actionUrl}
                      rel="noopener noreferrer"
                    >
                      Finish paying
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
