import {
  asCustomerId, asPaymentId, asRefundId, asSubscriptionId,
  type CreateCustomerInput, type CreatePaymentInput, type Customer, type Money, type Payment, type PaymentId, type Plan, type PlanId, type Refund,
  type RefundInput, type StartSubscriptionInput, type Subscription, type SubscriptionId,
} from "../contracts";
import { PaymentError, PaymentGateway, SubscriptionGateway } from "../gateway";
import { DodoClient, obj, text } from "./client";
import { currencyOf, refundStatus, toPayment, toPlan, toSubscription } from "./map";

/**
 * Dodo Payments, one-off payments.
 *
 * How Dodo differs from the contract, and what this does about it:
 *  - Dodo charges for products, not free amounts. A one-off payment is a checkout for one "pay what you want" product
 *    (`productId`, made in the Dodo dashboard), with the amount we choose. The person pays at `actionUrl`.
 *  - The payment gets its real id only once paid. Until then `createPayment` returns the checkout session's id with
 *    status "requires_action"; the signed webhook (payment.succeeded) brings the real id and the store renames it.
 *  - Dodo has no hold-then-capture and no cancel for a payment, so `capture` and `cancel` say so.
 *  - A refund is by product ("items"), so a partial refund names the same product.
 *  - Every payment and subscription carries `org_id` in its metadata; reading one that belongs to another
 *    organization answers "not found".
 */
export class DodoPaymentGateway extends PaymentGateway {
  readonly provider = "dodo";

  constructor(
    private readonly api: DodoClient,
    private readonly opts: { productId: string; returnUrl?: string },
  ) {
    super();
  }

  protected async doCreateCustomer(input: CreateCustomerInput): Promise<Customer> {
    const r = await this.api.request("POST", "/customers", { name: input.name?.trim() || input.email, email: input.email, metadata: { org_id: input.orgId } });
    const id = text(r.customer_id);
    if (!id) throw new PaymentError("provider_error", "Dodo Payments didn't return a customer id.");
    return { orgId: input.orgId, id: asCustomerId(id), email: input.email, name: input.name ?? null };
  }

  protected async doCreatePayment(input: CreatePaymentInput): Promise<Payment> {
    if (input.captureNow === false) throw new PaymentError("provider_error", "Dodo Payments can't hold a payment to take later.");
    const r = await this.api.request("POST", "/checkouts", {
      product_cart: [{ product_id: this.opts.productId, quantity: 1, amount: input.amount.amountMinor }],
      ...(input.customerId ? { customer: { customer_id: input.customerId } } : {}),
      ...(input.returnUrl ?? this.opts.returnUrl ? { return_url: input.returnUrl ?? this.opts.returnUrl } : {}),
      billing_currency: input.amount.currency,
      metadata: { ...input.metadata, ...(input.description ? { description: input.description.slice(0, 200) } : {}), org_id: input.orgId, idempotency_key: input.idempotencyKey },
    });
    const session = text(r.session_id);
    if (!session) throw new PaymentError("provider_error", "Dodo Payments didn't return a checkout.");
    return {
      orgId: input.orgId,
      id: asPaymentId(text(r.payment_id) ?? session),
      customerId: input.customerId ?? null,
      amount: input.amount,
      refunded: { amountMinor: 0, currency: input.amount.currency },
      status: "requires_action",
      description: input.description ?? null,
      actionUrl: text(r.checkout_url),
      createdAt: new Date(),
      metadata: { ...input.metadata, org_id: input.orgId },
    };
  }

  protected async doGetPayment(orgId: string, id: PaymentId): Promise<Payment | null> {
    try {
      const r = await this.api.request("GET", `/payments/${encodeURIComponent(id)}`);
      // Someone else's payment answers "not found", exactly like a missing one.
      if (obj(r.metadata).org_id !== orgId) return null;
      return toPayment(r, orgId);
    } catch (err) {
      if (err instanceof PaymentError && err.code === "not_found") return null;
      throw err;
    }
  }

  protected async doCapture(): Promise<Payment> {
    throw new PaymentError("provider_error", "Dodo Payments can't hold a payment and take it later.");
  }

  protected async doCancel(): Promise<Payment> {
    throw new PaymentError("provider_error", "Dodo Payments can't cancel a payment. Refund it instead once it has gone through.");
  }

  protected async doRefund(input: RefundInput, payment: Payment): Promise<Refund> {
    const amount = input.amount!;
    const whole = payment.refunded.amountMinor === 0 && amount.amountMinor === payment.amount.amountMinor;
    const r = await this.api.request("POST", "/refunds", {
      payment_id: input.paymentId,
      ...(input.reason ? { reason: input.reason.slice(0, 3000) } : {}),
      ...(whole ? {} : { currency: amount.currency, items: [{ item_id: this.opts.productId, amount: amount.amountMinor, tax_inclusive: true }] }),
      metadata: { org_id: input.orgId, idempotency_key: input.idempotencyKey },
    });
    const id = text(r.refund_id);
    if (!id) throw new PaymentError("provider_error", "Dodo Payments didn't return a refund id.");
    return { orgId: input.orgId, id: asRefundId(id), paymentId: input.paymentId, amount, status: refundStatus(r.status), reason: input.reason ?? null, createdAt: new Date() };
  }

  protected override minimumMinor(currency: Money["currency"]): number {
    currencyOf(currency);
    return 1;
  }
}

/** Dodo Payments, recurring plans (a plan is a recurring product). */
export class DodoSubscriptionGateway extends SubscriptionGateway {
  readonly provider = "dodo";

  constructor(
    private readonly api: DodoClient,
    private readonly opts: { returnUrl?: string } = {},
  ) {
    super();
  }

  /** Plans are paid by a customer too, and a setup with no one-off product still needs to make one. */
  async createCustomer(input: CreateCustomerInput): Promise<Customer> {
    const r = await this.api.request("POST", "/customers", { name: input.name?.trim() || input.email, email: input.email, metadata: { org_id: input.orgId } });
    const id = text(r.customer_id);
    if (!id) throw new PaymentError("provider_error", "Dodo Payments didn't return a customer id.");
    return { orgId: input.orgId, id: asCustomerId(id), email: input.email, name: input.name ?? null };
  }

  async listPlans(): Promise<Plan[]> {
    const r = await this.api.request("GET", "/products?recurring=true&page_size=100");
    return (Array.isArray(r.items) ? r.items : []).map(obj).map(toPlan);
  }

  async getPlan(id: PlanId): Promise<Plan | null> {
    try {
      return toPlan(await this.api.request("GET", `/products/${encodeURIComponent(id)}`));
    } catch (err) {
      if (err instanceof PaymentError && err.code === "not_found") return null;
      throw err;
    }
  }

  /** Dodo makes the subscription once the first payment goes through, so this returns "incomplete" with the page to pay at. */
  async start(input: StartSubscriptionInput): Promise<Subscription> {
    const r = await this.api.request("POST", "/checkouts", {
      product_cart: [{ product_id: input.planId, quantity: 1 }],
      customer: { customer_id: input.customerId },
      ...(this.opts.returnUrl ? { return_url: this.opts.returnUrl } : {}),
      ...(input.trialDays ? { subscription_data: { trial_period_days: input.trialDays } } : {}),
      metadata: { org_id: input.orgId, idempotency_key: input.idempotencyKey },
    });
    const session = text(r.session_id);
    if (!session) throw new PaymentError("provider_error", "Dodo Payments didn't return a checkout.");
    return { orgId: input.orgId, id: asSubscriptionId(session), customerId: input.customerId, planId: input.planId, status: "incomplete", currentPeriodEnd: null, cancelAtPeriodEnd: false, actionUrl: text(r.checkout_url) };
  }

  async get(orgId: string, id: SubscriptionId): Promise<Subscription | null> {
    try {
      const r = await this.api.request("GET", `/subscriptions/${encodeURIComponent(id)}`);
      return obj(r.metadata).org_id === orgId ? toSubscription(r, orgId) : null;
    } catch (err) {
      if (err instanceof PaymentError && err.code === "not_found") return null;
      throw err;
    }
  }

  async changePlan(orgId: string, id: SubscriptionId, planId: PlanId): Promise<Subscription> {
    await this.require(orgId, id);
    await this.api.request("POST", `/subscriptions/${encodeURIComponent(id)}/change-plan`, { product_id: planId, quantity: 1, proration_billing_mode: "prorated_immediately" });
    return this.require(orgId, id);
  }

  async cancel(orgId: string, id: SubscriptionId, atPeriodEnd: boolean): Promise<Subscription> {
    await this.require(orgId, id);
    await this.api.request("PATCH", `/subscriptions/${encodeURIComponent(id)}`, atPeriodEnd ? { cancel_at_next_billing_date: true } : { status: "cancelled" });
    return this.require(orgId, id);
  }

  private async require(orgId: string, id: SubscriptionId): Promise<Subscription> {
    const s = await this.get(orgId, id);
    if (!s) throw new PaymentError("not_found", "That subscription was not found in this organization.");
    return s;
  }
}
