/**
 * Payment contracts: plain, provider-neutral types (no Razorpay/Stripe/Drizzle types in here).
 * A provider implements the abstract classes in ./gateway.ts (the first one is Dodo Payments, in ./dodo).
 */

declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

/** Ids that must never be mixed up at compile time. */
export type PaymentId = Brand<string, "PaymentId">;
export type RefundId = Brand<string, "RefundId">;
export type CustomerId = Brand<string, "CustomerId">;
export type PlanId = Brand<string, "PlanId">;
export type SubscriptionId = Brand<string, "SubscriptionId">;
/** A key the caller makes up so a retry can never charge twice. */
export type IdempotencyKey = Brand<string, "IdempotencyKey">;

export const asPaymentId = (v: string) => v as PaymentId;
export const asRefundId = (v: string) => v as RefundId;
export const asCustomerId = (v: string) => v as CustomerId;
export const asPlanId = (v: string) => v as PlanId;
export const asSubscriptionId = (v: string) => v as SubscriptionId;
export const asIdempotencyKey = (v: string) => v as IdempotencyKey;

export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP";

/** Money is always a whole number of the smallest unit (paise, cents). Never a float. */
export type Money = { readonly amountMinor: number; readonly currency: CurrencyCode };

export type PaymentStatus = "requires_action" | "processing" | "authorized" | "succeeded" | "failed" | "canceled";
export type RefundStatus = "pending" | "succeeded" | "failed";
/** "incomplete" = started but not paid yet (the person still has to finish at `actionUrl`). */
export type SubscriptionStatus = "incomplete" | "trialing" | "active" | "past_due" | "paused" | "canceled";

/** Every record is tied to one organization, like the rest of the app's tenant data. */
export type OrgScoped = { readonly orgId: string };

export type Customer = OrgScoped & {
  id: CustomerId;
  email: string;
  name: string | null;
};

export type Payment = OrgScoped & {
  id: PaymentId;
  customerId: CustomerId | null;
  amount: Money;
  /** How much of it has been refunded so far. */
  refunded: Money;
  status: PaymentStatus;
  description: string | null;
  /** Where to send the person to finish paying, when the provider needs that. */
  actionUrl: string | null;
  createdAt: Date;
  metadata: Readonly<Record<string, string>>;
};

export type Refund = OrgScoped & {
  id: RefundId;
  paymentId: PaymentId;
  amount: Money;
  status: RefundStatus;
  reason: string | null;
  createdAt: Date;
};

export type Plan = {
  id: PlanId;
  name: string;
  price: Money;
  interval: "month" | "year";
};

export type Subscription = OrgScoped & {
  id: SubscriptionId;
  customerId: CustomerId;
  planId: PlanId;
  status: SubscriptionStatus;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  /** Where the person finishes paying, while the subscription is "incomplete". */
  actionUrl: string | null;
};

/* ---------- Inputs ---------- */

export type CreateCustomerInput = OrgScoped & { email: string; name?: string };

export type CreatePaymentInput = OrgScoped & {
  amount: Money;
  customerId?: CustomerId;
  description?: string;
  /** Where the provider sends the person back to after paying. */
  returnUrl?: string;
  /** Take the money now (true, default) or only hold it until `capture` (false). */
  captureNow?: boolean;
  metadata?: Record<string, string>;
  idempotencyKey: IdempotencyKey;
};

export type RefundInput = OrgScoped & {
  paymentId: PaymentId;
  /** Leave out to refund what is left. */
  amount?: Money;
  reason?: string;
  idempotencyKey: IdempotencyKey;
};

export type StartSubscriptionInput = OrgScoped & {
  customerId: CustomerId;
  planId: PlanId;
  trialDays?: number;
  idempotencyKey: IdempotencyKey;
};

/* ---------- Webhooks ---------- */

/** What a provider tells us happened. Switch on `type` and TypeScript narrows `data`. */
export type PaymentEvent =
  | { type: "payment.succeeded"; eventId: string; data: Payment }
  | { type: "payment.failed"; eventId: string; data: Payment }
  | { type: "payment.refunded"; eventId: string; data: Refund }
  | { type: "subscription.updated"; eventId: string; data: Subscription }
  | { type: "subscription.canceled"; eventId: string; data: Subscription };

export type PaymentEventType = PaymentEvent["type"];
export type PaymentEventOf<T extends PaymentEventType> = Extract<PaymentEvent, { type: T }>;

/** The raw request exactly as it arrived (signatures are checked over the raw body). */
export type RawWebhook = { readonly body: string; readonly headers: Readonly<Record<string, string | undefined>> };

export type PaymentEventHandlers = { [T in PaymentEventType]?: (event: PaymentEventOf<T>) => Promise<void> };

/** Same shape as the app's other repositories: every method takes the organization id. */
export type PaymentRecordFilter = { customerId?: CustomerId; status?: PaymentStatus; limit?: number; offset?: number };
