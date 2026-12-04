import "server-only";
import { asIdempotencyKey, asPlanId, type Payment, type Plan, type Subscription } from "@/server/payments/contracts";
import { dodoFromEnv } from "@/server/payments/dodo";
import { PaymentError } from "@/server/payments/gateway";
import type { Repositories } from "@/server/repositories";
import { isManager, type Ctx } from "./base";

const MAX_ONE_OFF_MINOR = 10_000_000_00; // 1 crore rupees, in paise

export type BillingView = {
  /** False until DODO_API_KEY is set. */
  configured: boolean;
  canPayOnce: boolean;
  plans: Plan[];
  /** Set when the plans couldn't be loaded from Dodo. */
  plansError: string | null;
  subscriptions: Subscription[];
  payments: Payment[];
  testMode: boolean;
};

/**
 * Charging: pick a plan or pay an amount, then finish on Dodo's own page. Only owners and admins see and use it.
 * What was paid arrives later by the signed webhook (src/app/api/payments/dodo/webhook), so a payment started here
 * shows "waiting" until then. Nothing is saved for a subscription until it is paid.
 */
export class BillingService {
  constructor(private readonly repos: Repositories) {}

  async view(ctx: Ctx): Promise<BillingView | null> {
    if (!isManager(ctx)) return null;
    const dodo = dodoFromEnv();
    const [subscriptions, payments] = await Promise.all([this.repos.payments.subscriptionsOf(ctx.orgId), this.repos.payments.list(ctx.orgId, { limit: 20 })]);
    let plans: Plan[] = [];
    let plansError: string | null = null;
    if (dodo) {
      try {
        plans = await dodo.subscriptions.listPlans();
      } catch (err) {
        console.error("[billing] could not load plans", err);
        plansError = "Couldn't load the plans from Dodo Payments just now.";
      }
    }
    return { configured: Boolean(dodo), canPayOnce: Boolean(dodo?.payments), plans, plansError, subscriptions, payments, testMode: (process.env.DODO_API_KEY ?? "").startsWith("dodo_test_") };
  }

  /** Starts a plan. Returns the page to pay on, or a reason in plain words. */
  async subscribe(ctx: Ctx, person: { email: string; name: string }, planId: string): Promise<{ url: string } | { error: string }> {
    if (!isManager(ctx)) return { error: "Only an owner or admin can start a plan." };
    const dodo = dodoFromEnv();
    if (!dodo) return { error: "Payments aren't set up yet." };
    try {
      const customer = await this.customerFor(ctx, person, dodo);
      const sub = await dodo.subscriptions.start({ orgId: ctx.orgId, customerId: customer, planId: asPlanId(planId), idempotencyKey: asIdempotencyKey(`${ctx.orgId}:${planId}:${Date.now()}`) });
      return sub.actionUrl ? { url: sub.actionUrl } : { error: "Dodo Payments didn't give a page to pay on." };
    } catch (err) {
      return { error: this.words(err) };
    }
  }

  /** A one-off payment of `amountRupees`. */
  async payOnce(ctx: Ctx, person: { email: string; name: string }, input: { amountRupees: unknown; description: unknown }): Promise<{ url: string } | { error: string }> {
    if (!isManager(ctx)) return { error: "Only an owner or admin can take a payment." };
    const dodo = dodoFromEnv();
    if (!dodo?.payments) return { error: "One-off payments aren't set up yet (DODO_PRODUCT_ID)." };
    const rupees = Number(String(input.amountRupees ?? "").replace(/,/g, ""));
    const minor = Math.round(rupees * 100);
    if (!Number.isFinite(rupees) || minor < 100 || minor > MAX_ONE_OFF_MINOR) return { error: "Enter an amount from ₹1 to ₹1,00,00,000." };
    const description = typeof input.description === "string" ? input.description.trim().slice(0, 200) : "";
    try {
      const customer = await this.customerFor(ctx, person, dodo);
      const p = await dodo.payments.createPayment({
        orgId: ctx.orgId,
        amount: { amountMinor: minor, currency: "INR" },
        customerId: customer,
        description: description || undefined,
        idempotencyKey: asIdempotencyKey(`${ctx.orgId}:once:${Date.now()}`),
      });
      await this.repos.payments.save(p);
      await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "payment.start", targetType: "payment", targetId: p.id, meta: { amountMinor: minor } });
      return p.actionUrl ? { url: p.actionUrl } : { error: "Dodo Payments didn't give a page to pay on." };
    } catch (err) {
      return { error: this.words(err) };
    }
  }

  private async customerFor(ctx: Ctx, person: { email: string; name: string }, dodo: NonNullable<ReturnType<typeof dodoFromEnv>>) {
    const known = await this.repos.payments.customerByEmail(ctx.orgId, person.email);
    if (known) return known.id;
    const created = await dodo.subscriptions.createCustomer({ orgId: ctx.orgId, email: person.email, name: person.name });
    await this.repos.payments.saveCustomer(created);
    return created.id;
  }

  private words(err: unknown): string {
    if (err instanceof PaymentError) return err.message;
    console.error("[billing]", err);
    return "Couldn't reach Dodo Payments just now. Please try again.";
  }
}
