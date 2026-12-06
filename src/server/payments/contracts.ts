declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };

export type PaymentId = Brand<string, "PaymentId">;
export type RefundId = Brand<string, "RefundId">;
export type CustomerId = Brand<string, "CustomerId">;
export type PlanId = Brand<string, "PlanId">;
export type SubscriptionId = Brand<string, "SubscriptionId">;
export type IdempotencyKey = Brand<string, "IdempotencyKey">;

export const asPaymentId = (v: string) => v as PaymentId;
export const asRefundId = (v: string) => v as RefundId;
export const asCustomerId = (v: string) => v as CustomerId;
export const asPlanId = (v: string) => v as PlanId;
export const asSubscriptionId = (v: string) => v as SubscriptionId;
export const asIdempotencyKey = (v: string) => v as IdempotencyKey;

export type CurrencyCode = "INR" | "USD" | "EUR" | "GBP";

export type Money = {
  readonly amountMinor: number;
  readonly currency: CurrencyCode;
};

export type PaymentStatus =
  | "requires_action"
  | "processing"
  | "authorized"
  | "succeeded"
  | "failed"
  | "canceled";
export type RefundStatus = "pending" | "succeeded" | "failed";
export type SubscriptionStatus =
  | "incomplete"
  | "trialing"
  | "active"
  | "past_due"
  | "paused"
  | "canceled";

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
  refunded: Money;
  status: PaymentStatus;
  description: string | null;
  actionUrl: string | null;
  createdAt: Date;
  metadata: Readonly<Record<string, string>>;
  providerUpdatedAt?: Date | null;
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
  /** Users bought on top of the plan's included ones. */
  extraUsers?: number;
  actionUrl: string | null;
  providerUpdatedAt?: Date | null;
  replaces?: SubscriptionId | null;
};

export const PENDING_SUBSCRIPTION_PREFIX = "pending:";
export const PENDING_SUBSCRIPTION_TTL_MS = 24 * 60 * 60 * 1000;
export const pendingSubscriptionId = (key: IdempotencyKey) =>
  asSubscriptionId(`${PENDING_SUBSCRIPTION_PREFIX}${key}`);
export const isPendingSubscriptionId = (id: string) =>
  id.startsWith(PENDING_SUBSCRIPTION_PREFIX);

export type CreateCustomerInput = OrgScoped & { email: string; name?: string };

export const RESERVED_METADATA_KEYS: readonly string[] = [
  "checkout_session_id",
  "org_id",
  "idempotency_key",
  "pending_subscription_id",
];

export type CreatePaymentInput = OrgScoped & {
  amount: Money;
  customerId?: CustomerId;
  description?: string;
  returnUrl?: string;
  captureNow?: boolean;
  metadata?: Record<string, string>;
  idempotencyKey: IdempotencyKey;
};

export type RefundInput = OrgScoped & {
  paymentId: PaymentId;
  amount?: Money;
  reason?: string;
  idempotencyKey: IdempotencyKey;
};

/** An add-on on a subscription, such as extra users. */
export type AddonLine = { addonId: string; quantity: number };

export type ChangeSubscriptionInput = {
  planId: PlanId;
  /** The full add-on list after the change: Dodo drops any add-on left out. */
  addons: AddonLine[];
  /** "now" charges the difference for the rest of the period; "next_billing_date" changes nothing until then. */
  when: "now" | "next_billing_date";
};

export type StartSubscriptionInput = OrgScoped & {
  customerId: CustomerId;
  planId: PlanId;
  addons?: AddonLine[];
  trialDays?: number;
  idempotencyKey: IdempotencyKey;
};

export type PaymentEvent =
  | { type: "payment.succeeded"; eventId: string; data: Payment }
  | { type: "payment.failed"; eventId: string; data: Payment }
  | { type: "payment.refunded"; eventId: string; data: Refund }
  | { type: "subscription.updated"; eventId: string; data: Subscription }
  | { type: "subscription.canceled"; eventId: string; data: Subscription };

export type PaymentEventType = PaymentEvent["type"];
export type PaymentEventOf<T extends PaymentEventType> = Extract<
  PaymentEvent,
  { type: T }
>;

export type RawWebhook = {
  readonly body: string;
  readonly headers: Readonly<Record<string, string | undefined>>;
};

export type PaymentEventHandlers = {
  [T in PaymentEventType]?: (event: PaymentEventOf<T>) => Promise<void>;
};

export type PaymentRecordFilter = {
  customerId?: CustomerId;
  status?: PaymentStatus;
  limit?: number;
  offset?: number;
};
