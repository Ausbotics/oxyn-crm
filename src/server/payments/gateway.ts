import { RESERVED_METADATA_KEYS } from "./contracts";
import type {
  ChangeSubscriptionInput,
  CreateCustomerInput,
  CreatePaymentInput,
  Customer,
  CustomerId,
  Money,
  Payment,
  PaymentEvent,
  PaymentEventHandlers,
  PaymentId,
  PaymentRecordFilter,
  Plan,
  PlanId,
  RawWebhook,
  Refund,
  RefundInput,
  StartSubscriptionInput,
  Subscription,
  SubscriptionId,
} from "./contracts";

export class PaymentError extends Error {
  constructor(
    readonly code:
      | "invalid_amount"
      | "not_found"
      | "declined"
      | "already_refunded"
      | "bad_signature"
      | "provider_error"
      | "retry_later",
    message: string,
  ) {
    super(message);
    this.name = "PaymentError";
  }
}

export abstract class PaymentGateway {
  abstract readonly provider: string;

  protected abstract doCreateCustomer(
    input: CreateCustomerInput,
  ): Promise<Customer>;
  protected abstract doCreatePayment(
    input: CreatePaymentInput,
  ): Promise<Payment>;
  protected abstract doGetPayment(
    orgId: string,
    id: PaymentId,
  ): Promise<Payment | null>;
  protected abstract doCapture(
    orgId: string,
    id: PaymentId,
    amount: Money,
  ): Promise<Payment>;
  protected abstract doCancel(orgId: string, id: PaymentId): Promise<Payment>;
  protected abstract doRefund(
    input: RefundInput,
    payment: Payment,
  ): Promise<Refund>;

  protected minimumMinor(_currency: Money["currency"]): number {
    return 1;
  }

  protected assertMoney(m: Money): void {
    if (
      !Number.isSafeInteger(m.amountMinor) ||
      m.amountMinor < this.minimumMinor(m.currency)
    ) {
      throw new PaymentError(
        "invalid_amount",
        "The amount must be a whole number of the smallest unit and above the minimum.",
      );
    }
  }

  createCustomer(input: CreateCustomerInput): Promise<Customer> {
    return this.doCreateCustomer(input);
  }

  createPayment(input: CreatePaymentInput): Promise<Payment> {
    this.assertMoney(input.amount);
    return this.doCreatePayment({
      captureNow: true,
      ...input,
      metadata: withoutReserved(input.metadata),
    });
  }

  getPayment(orgId: string, id: PaymentId): Promise<Payment | null> {
    return this.doGetPayment(orgId, id);
  }

  async capture(
    orgId: string,
    id: PaymentId,
    amount?: Money,
  ): Promise<Payment> {
    const p = await this.require(orgId, id);
    const take = amount ?? p.amount;
    this.assertMoney(take);
    if (
      take.currency !== p.amount.currency ||
      take.amountMinor > p.amount.amountMinor
    ) {
      throw new PaymentError(
        "invalid_amount",
        "You can't take more than was held.",
      );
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
    const wanted = input.amount ?? {
      amountMinor: left,
      currency: p.amount.currency,
    };
    this.assertMoney(wanted);
    if (wanted.currency !== p.amount.currency || wanted.amountMinor > left) {
      throw new PaymentError(
        "already_refunded",
        "That is more than is left to refund.",
      );
    }
    return this.doRefund({ ...input, amount: wanted }, p);
  }

  private async require(orgId: string, id: PaymentId): Promise<Payment> {
    const p = await this.doGetPayment(orgId, id);
    if (!p)
      throw new PaymentError(
        "not_found",
        "That payment was not found in this organization.",
      );
    return p;
  }
}

export function withoutReserved(
  metadata: Record<string, string> | undefined,
): Record<string, string> | undefined {
  if (!metadata) return undefined;
  return Object.fromEntries(
    Object.entries(metadata).filter(
      ([k]) => !RESERVED_METADATA_KEYS.includes(k),
    ),
  );
}

export abstract class SubscriptionGateway {
  abstract readonly provider: string;

  abstract listPlans(): Promise<Plan[]>;
  abstract getPlan(id: PlanId): Promise<Plan | null>;
  abstract start(input: StartSubscriptionInput): Promise<Subscription>;
  abstract get(orgId: string, id: SubscriptionId): Promise<Subscription | null>;
  abstract changePlan(
    orgId: string,
    id: SubscriptionId,
    input: ChangeSubscriptionInput,
  ): Promise<Subscription>;
  abstract cancel(
    orgId: string,
    id: SubscriptionId,
    atPeriodEnd: boolean,
  ): Promise<Subscription>;
}

export abstract class PaymentWebhook {
  protected abstract verify(raw: RawWebhook): Promise<PaymentEvent | null>;

  protected abstract once(
    eventId: string,
    act: (store: PaymentRecordStore) => Promise<void>,
  ): Promise<boolean>;

  async handle(
    raw: RawWebhook,
    handlers: (store: PaymentRecordStore) => PaymentEventHandlers,
  ): Promise<"handled" | "duplicate" | "ignored"> {
    const event = await this.verify(raw);
    if (!event) return "ignored";
    const fresh = await this.once(event.eventId, async (store) => {
      const run = handlers(store)[event.type] as
        | ((e: PaymentEvent) => Promise<void>)
        | undefined;
      if (run) await run(event);
    });
    return fresh ? "handled" : "duplicate";
  }
}

export abstract class PaymentRecordStore {
  abstract save(payment: Payment): Promise<void>;
  abstract find(orgId: string, id: PaymentId): Promise<Payment | null>;
  abstract list(
    orgId: string,
    filter?: PaymentRecordFilter,
  ): Promise<Payment[]>;
  abstract byIdempotencyKey(
    orgId: string,
    key: string,
  ): Promise<Payment | null>;
  abstract saveRefund(refund: Refund): Promise<void>;
  abstract refundsOf(orgId: string, paymentId: PaymentId): Promise<Refund[]>;
  abstract customer(orgId: string, id: CustomerId): Promise<Customer | null>;
  abstract saveCustomer(customer: Customer): Promise<void>;
  abstract customerByEmail(
    orgId: string,
    email: string,
  ): Promise<Customer | null>;
  abstract subscriptionsOf(orgId: string): Promise<Subscription[]>;
  abstract rename(orgId: string, from: PaymentId, to: PaymentId): Promise<void>;
  abstract saveSubscription(subscription: Subscription): Promise<void>;
  abstract claimPendingSubscription(
    subscription: Subscription,
  ): Promise<boolean>;
  abstract dropPendingSubscription(
    orgId: string,
    id: SubscriptionId,
  ): Promise<void>;
  abstract purgeStalePendingSubscriptions(orgId: string): Promise<number>;
  abstract findSubscription(
    orgId: string,
    id: SubscriptionId,
  ): Promise<Subscription | null>;
  abstract orgOfPayment(id: PaymentId): Promise<string | null>;
  abstract orgOfSubscription(id: SubscriptionId): Promise<string | null>;
  abstract once(
    eventId: string,
    provider: string,
    act: (store: PaymentRecordStore) => Promise<void>,
  ): Promise<boolean>;
  abstract markEvent(eventId: string, provider: string): Promise<void>;
  abstract purgeWebhookEvents(olderThan: Date): Promise<number>;
}
