import {
  asCustomerId, asPaymentId, asPlanId, asRefundId, asSubscriptionId,
  type CurrencyCode, type Money, type Payment, type PaymentStatus, type Plan, type Refund, type RefundStatus, type Subscription, type SubscriptionStatus,
} from "../contracts";
import { PaymentError } from "../gateway";
import { int, obj, stringMap, text, when, type Json } from "./utils";
import { extraUserAddonIds } from "@/server/plans/plans";

const CURRENCIES: readonly CurrencyCode[] = ["INR", "USD", "EUR", "GBP"];
export function currencyOf(v: unknown): CurrencyCode {
  const c = typeof v === "string" ? v.toUpperCase() : "";
  if ((CURRENCIES as readonly string[]).includes(c)) return c as CurrencyCode;
  throw new PaymentError("provider_error", `The currency ${c || "(none)"} isn't supported here yet.`);
}
const withoutKey = (m: Record<string, string>, key: string) => Object.fromEntries(Object.entries(m).filter(([k]) => k !== key));
const money = (amountMinor: unknown, currency: unknown): Money => ({ amountMinor: int(amountMinor), currency: currencyOf(currency) });

export function paymentStatus(s: unknown): PaymentStatus {
  switch (s) {
    case "succeeded": return "succeeded";
    case "failed": return "failed";
    case "cancelled": return "canceled";
    case "processing": return "processing";
    case "requires_capture": case "partially_captured": case "partially_captured_and_capturable": return "authorized";
    default: return "requires_action";
  }
}

export function refundStatus(s: unknown): RefundStatus {
  return s === "succeeded" ? "succeeded" : s === "failed" ? "failed" : "pending";
}

export function subscriptionStatus(s: unknown): SubscriptionStatus {
  switch (s) {
    case "active": return "active";
    case "on_hold": case "past_due": return "past_due";
    case "paused": return "paused";
    case "cancelled": case "failed": case "expired": return "canceled";
    default: return "incomplete";
  }
}

export function toPayment(raw: Json, orgId: string, at: Date | null = null): Payment {
  const refunded = (Array.isArray(raw.refunds) ? raw.refunds : []).map(obj).filter((r) => r.status === undefined || r.status === "succeeded").reduce((n, r) => n + int(r.amount), 0);
  const currency = currencyOf(raw.currency);
  return {
    orgId,
    id: asPaymentId(text(raw.payment_id) ?? ""),
    customerId: text(obj(raw.customer).customer_id) ? asCustomerId(text(obj(raw.customer).customer_id)!) : null,
    amount: money(raw.total_amount, currency),
    refunded: { amountMinor: refunded, currency },
    status: paymentStatus(raw.status),
    description: text(obj(raw.metadata).description),
    actionUrl: text(raw.payment_link),
    createdAt: when(raw.created_at) ?? new Date(),
    metadata: { ...withoutKey(stringMap(raw.metadata), "checkout_session_id"), ...(text(raw.checkout_session_id) ? { checkout_session_id: text(raw.checkout_session_id)! } : {}) },
    providerUpdatedAt: at,
  };
}

export function toRefund(raw: Json, orgId: string, fallback: { paymentId: string; amount: Money }): Refund {
  return {
    orgId,
    id: asRefundId(text(raw.refund_id) ?? ""),
    paymentId: asPaymentId(text(raw.payment_id) ?? fallback.paymentId),
    amount: typeof raw.amount === "number" && raw.amount > 0 ? money(raw.amount, raw.currency ?? fallback.amount.currency) : fallback.amount,
    status: refundStatus(raw.status),
    reason: text(raw.reason),
    createdAt: when(raw.created_at) ?? new Date(),
  };
}

/**
 * Extra users bought on a subscription: the quantity of its "Extra user" add-ons.
 * The add-ons named by DODO_EXTRA_USER_ADDON_MONTHLY / _YEARLY (or DODO_EXTRA_USER_ADDON_IDS) count; with none
 * named, every add-on counts, since extra users are the only add-on sold. Undefined when Dodo didn't send the add-on list, so a stored
 * count is kept rather than reset.
 */
export function extraUsersOf(raw: Json, env: Record<string, string | undefined> = process.env): number | undefined {
  if (!Array.isArray(raw.addons)) return undefined;
  const ids = extraUserAddonIds(env);
  return raw.addons
    .map(obj)
    .filter((a) => ids.length === 0 || ids.includes(text(a.addon_id) ?? ""))
    .reduce((n, a) => n + Math.max(0, int(a.quantity)), 0);
}

export function toSubscription(raw: Json, orgId: string, extra: { actionUrl?: string | null; at?: Date | null } = {}): Subscription {
  const extraUsers = extraUsersOf(raw);
  return {
    orgId,
    id: asSubscriptionId(text(raw.subscription_id) ?? ""),
    customerId: asCustomerId(text(obj(raw.customer).customer_id) ?? ""),
    planId: asPlanId(text(raw.product_id) ?? ""),
    status: subscriptionStatus(raw.status),
    currentPeriodEnd: when(raw.next_billing_date),
    cancelAtPeriodEnd: raw.cancel_at_next_billing_date === true,
    ...(extraUsers === undefined ? {} : { extraUsers }),
    actionUrl: extra.actionUrl ?? null,
    providerUpdatedAt: extra.at ?? null,
  };
}

export function toPlan(raw: Json): Plan {
  const detail = obj(raw.price_detail);
  const interval = String(detail.payment_frequency_interval ?? detail.subscription_period_interval ?? "").toLowerCase();
  return {
    id: asPlanId(text(raw.product_id) ?? ""),
    name: text(raw.name) ?? "Plan",
    price: money(raw.price ?? detail.price, raw.currency ?? detail.currency),
    interval: interval.startsWith("year") ? "year" : "month",
  };
}
