import { notFound } from "next/navigation";
import { PayOnceForm, PlanButton } from "@/components/billing/BillingForms";
import { CardHead, Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { ctxOf, service } from "@/server/services/base";
import { BillingService } from "@/server/services/billing.service";

const inr = (minor: number, currency: string) => new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: minor % 100 ? 2 : 0 }).format(minor / 100);
const STATUS: Record<string, string> = {
  requires_action: "Waiting for payment", processing: "Processing", authorized: "Held", succeeded: "Paid", failed: "Failed", canceled: "Canceled",
  incomplete: "Not paid yet", trialing: "Trial", active: "Active", past_due: "Payment due", paused: "Paused",
};

export default async function BillingPage() {
  const user = await requireUser();
  const view = await (await service(BillingService)).view(ctxOf(user));
  if (!view) notFound();
  return (
    <main className="main">
      <PageHead title="Billing" sub="Plans and payments through Dodo Payments. You pay on Dodo's own page, so no card details touch this app." />
      {!view.configured ? (
        <section className="card">
          <Empty title="Payments aren't set up yet">Add DODO_API_KEY, DODO_WEBHOOK_SECRET and DODO_PRODUCT_ID in the server settings. The steps are in queue.md.</Empty>
        </section>
      ) : (
        <>
          {view.testMode && <p className="small muted">Test mode: no real money moves.</p>}
          <section className="card" aria-label="Plans">
            <CardHead title="Plans" aside={`${view.plans.length}`} />
            <div className="tpl-pad">
              {view.plansError && <p className="modal-error">{view.plansError}</p>}
              {view.plans.length === 0 && !view.plansError ? (
                <p className="small muted">No recurring products yet. Make one in the Dodo dashboard and it shows up here.</p>
              ) : (
                <ul className="tp-list">
                  {view.plans.map((p) => (
                    <li key={p.id}>
                      <div>
                        <strong>{p.name}</strong>
                        <span className="small muted">
                          {" "}
                          · {inr(p.price.amountMinor, p.price.currency)} / {p.interval}
                        </span>
                      </div>
                      <PlanButton planId={p.id} label="Choose plan" />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
          {view.canPayOnce && (
            <section className="card" aria-label="Pay an amount">
              <CardHead title="Pay an amount" aside="One-off" />
              <div className="tpl-pad">
                <PayOnceForm />
              </div>
            </section>
          )}
          <section className="card" aria-label="Your plan">
            <CardHead title="Your plan" aside={`${view.subscriptions.length}`} />
            <div className="tpl-pad">
              {view.subscriptions.length === 0 ? (
                <p className="small muted">No plan yet. A plan appears here once its first payment goes through.</p>
              ) : (
                <ul className="tp-list">
                  {view.subscriptions.map((s) => (
                    <li key={s.id}>
                      <span>
                        <strong>{STATUS[s.status] ?? s.status}</strong>
                        {s.currentPeriodEnd ? <span className="small muted"> · renews {s.currentPeriodEnd.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}</span> : null}
                        {s.cancelAtPeriodEnd ? <span className="small muted"> · ends then</span> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
          <section className="card" aria-label="Payments">
            <CardHead title="Payments" aside={`${view.payments.length}`} />
            <div className="tpl-pad">
              {view.payments.length === 0 ? (
                <p className="small muted">No payments yet.</p>
              ) : (
                <ul className="tp-list">
                  {view.payments.map((p) => (
                    <li key={p.id}>
                      <span>
                        <strong>{inr(p.amount.amountMinor, p.amount.currency)}</strong>
                        <span className="small muted">
                          {" "}
                          · {STATUS[p.status] ?? p.status}
                          {p.refunded.amountMinor > 0 ? ` · ${inr(p.refunded.amountMinor, p.refunded.currency)} refunded` : ""}
                          {p.description ? ` · ${p.description}` : ""} · {p.createdAt.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}
                        </span>
                      </span>
                      {p.status === "requires_action" && p.actionUrl && (
                        <a className="a-btn a-btn-sm a-btn-ghost" href={p.actionUrl} rel="noopener noreferrer">
                          Finish paying
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}
    </main>
  );
}
