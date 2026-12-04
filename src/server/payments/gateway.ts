import type {
  CreateCustomerInput, CreatePaymentInput, Customer, CustomerId, Money, Payment, PaymentEvent, PaymentEventHandlers,
  PaymentId, PaymentRecordFilter, Plan, PlanId, RawWebhook, Refund, RefundInput, StartSubscriptionInput, Subscription,
  SubscriptionId,
} from "./contracts";

/** Thrown for anything a provider refuses or a caller got wrong. `code` is for code, `message` for people. */
export class PaymentError extends Error {
  constructor(
    readonly code: "invalid_amount" | "not_found" | "declined" | "already_refunded" | "bad_signature" | "provider_error",
    message: string,
  ) {
    super(message);
    this.name = "PaymentError";
  }
}

/**
 * Takes one-off payments. A provider (Razorpay, Stripe, ...) extends this and fills in the `protected abstract`
 * methods. Callers use the public methods, which check the input first, so no provider repeats those checks.
 */
export abstract class PaymentGateway {
  /** The provider's name, for logs ("razorpay"). */
  abstract readonly provider: string;

  protected abstract doCreateCustomer(input: CreateCustomerInput): Promise<Customer>;
  protected abstract doCreatePayment(input: CreatePaymentInput): Promise<Payment>;
  protected abstract doGetPayment(orgId: string, id: PaymentId): Promise<Payment | null>;
  protected abstract doCapture(orgId: string, id: PaymentId, amount: Money): Promise<Payment>;
  protected abstract doCancel(orgId: string, id: PaymentId): Promise<Payment>;
  protected abstract doRefund(input: RefundInput, payment: Payment): Promise<Refund>;

  /** The smallest amount the provider accepts, per currency. Override when it differs. */
  protected minimumMinor(_currency: Money["currency"]): number {
    return 1;
  }

  protected assertMoney(m: Money): void {
    if (!Number.isSafeInteger(m.amountMinor) || m.amountMinor < this.minimumMinor(m.currency)) {
      throw new PaymentError("invalid_amount", "The amount must be a whole number of the smallest unit and above the minimum.");
    }
  }

  createCustomer(input: CreateCustomerInput): Promise<Customer> {
    return this.doCreateCustomer(input);
  }

  createPayment(input: CreatePaymentInput): Promise<Payment> {
    this.assertMoney(input.amount);
    return this.doCreatePayment({ captureNow: true, ...input });
  }

  getPayment(orgId: string, id: PaymentId): Promise<Payment | null> {
    return this.doGetPayment(orgId, id);
  }

  async capture(orgId: string, id: PaymentId, amount?: Money): Promise<Payment> {
    const p = await this.require(orgId, id);
    const take = amount ?? p.amount;
    this.assertMoney(take);
    if (take.currency !== p.amount.currency || take.amountMinor > p.amount.amountMinor) {
      throw new PaymentError("invalid_amount", "You can't take more than was held.");
    }
    return this.doCapture(orgId, id, take);
  }

  async cancel(orgId: string, id: PaymentId): Promise<Payment> {
    await this.require(orgId, id);
    return this.doCancel(orgId, id);
  }

  async refund(input: RefundInput): Promise<Refund> {
    const p = await this.require(input.orgId, input.paymentId);
    const left = p.amount.amountMinor - p.refunded.amountMinor;
    const wanted = input.amount ?? { amountMinor: left, currency: p.amount.currency };
    this.assertMoney(wanted);
    if (wanted.currency !== p.amount.currency || wanted.amountMinor > left) {
      throw new PaymentError("already_refunded", "That is more than is left to refund.");
    }
    return this.doRefund({ ...input, amount: wanted }, p);
  }

  private async require(orgId: string, id: PaymentId): Promise<Payment> {
    const p = await this.doGetPayment(orgId, id);
    if (!p) throw new PaymentError("not_found", "That payment was not found in this organization.");
    return p;
  }
}

/** Recurring plans. Kept apart from PaymentGateway so a provider can offer one without the other. */
export abstract class SubscriptionGateway {
  abstract readonly provider: string;

  abstract listPlans(): Promise<Plan[]>;
  abstract getPlan(id: PlanId): Promise<Plan | null>;
  abstract start(input: StartSubscriptionInput): Promise<Subscription>;
  abstract get(orgId: string, id: SubscriptionId): Promise<Subscription | null>;
  abstract changePlan(orgId: string, id: SubscriptionId, planId: PlanId): Promise<Subscription>;
  /** `atPeriodEnd` true keeps it running until the paid time is up. */
  abstract cancel(orgId: string, id: SubscriptionId, atPeriodEnd: boolean): Promise<Subscription>;
}

/**
 * Checks a provider's webhook and hands the typed event to the right handler.
 * A provider only writes `verify` (signature check + turning its JSON into a PaymentEvent).
 */
export abstract class PaymentWebhook {
  /**
   * Throws PaymentError("bad_signature") when the request isn't really from the provider.
   * Returns null for a genuine event of a kind we don't act on (or one we can't tie to an organization).
   */
  protected abstract verify(raw: RawWebhook): Promise<PaymentEvent | null>;

  /** Ids already handled, so a provider that sends the same event twice only acts once. */
  protected abstract alreadySeen(eventId: string): Promise<boolean>;
  protected abstract markSeen(eventId: string): Promise<void>;

  async handle(raw: RawWebhook, handlers: PaymentEventHandlers): Promise<"handled" | "duplicate" | "ignored"> {
    const event = await this.verify(raw);
    if (!event) return "ignored";
    if (await this.alreadySeen(event.eventId)) return "duplicate";
    const run = handlers[event.type] as ((e: PaymentEvent) => Promise<void>) | undefined;
    if (!run) return "ignored";
    await run(event);
    await this.markSeen(event.eventId);
    return "handled";
  }
}

/** Our own copy of what was paid, per organization (Postgres: repositories/drizzle/payments.ts). Every method takes the organization id. */
export abstract class PaymentRecordStore {
  abstract save(payment: Payment): Promise<void>;
  abstract find(orgId: string, id: PaymentId): Promise<Payment | null>;
  abstract list(orgId: string, filter?: PaymentRecordFilter): Promise<Payment[]>;
  abstract saveRefund(refund: Refund): Promise<void>;
  abstract refundsOf(orgId: string, paymentId: PaymentId): Promise<Refund[]>;
  abstract customer(orgId: string, id: CustomerId): Promise<Customer | null>;
  abstract saveCustomer(customer: Customer): Promise<void>;
  abstract customerByEmail(orgId: string, email: string): Promise<Customer | null>;
  /** This organization's subscriptions, newest first. */
  abstract subscriptionsOf(orgId: string): Promise<Subscription[]>;
  /** The provider gives a payment its real id only after it is paid: moves what was saved under the checkout's id. No-op when absent. */
  abstract rename(orgId: string, from: PaymentId, to: PaymentId): Promise<void>;
  abstract saveSubscription(subscription: Subscription): Promise<void>;
  abstract findSubscription(orgId: string, id: SubscriptionId): Promise<Subscription | null>;
  /**
   * Which organization a payment or subscription we saved belongs to. Only for routing an already verified webhook
   * (its id came from the provider, signed); never use it to read or show anything.
   */
  abstract orgOfPayment(id: PaymentId): Promise<string | null>;
  abstract orgOfSubscription(id: SubscriptionId): Promise<string | null>;
  /** Webhook ids already acted on. */
  abstract eventSeen(eventId: string): Promise<boolean>;
  abstract markEvent(eventId: string, provider: string): Promise<void>;
}
