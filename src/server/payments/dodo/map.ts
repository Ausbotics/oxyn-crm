import {
  asCustomerId, asPaymentId, asPlanId, asRefundId, asSubscriptionId,
  type CurrencyCode, type Money, type Payment, type PaymentStatus, type Plan, type Refund, type RefundStatus, type Subscription, type SubscriptionStatus,
} from "../contracts";
import { PaymentError } from "../gateway";
import { int, obj, stringMap, text, when, type Json } from "./client";

/** Turning Dodo's JSON into the app's own types. Only fields the Dodo docs list are read; anything missing becomes empty. */

const CURRENCIES: readonly CurrencyCode[] = ["INR", "USD", "EUR", "GBP"];
export function currencyOf(v: unknown): CurrencyCode {
  const c = typeof v === "string" ? v.toUpperCase() : "";
  if ((CURRENCIES as readonly string[]).includes(c)) return c as CurrencyCode;
  throw new PaymentError("provider_error", `The currency ${c || "(none)"} isn't supported here yet.`);
}
const money = (amountMinor: unknown, currency: unknown): Money => ({ amountMinor: int(amountMinor), currency: currencyOf(currency) });

export function paymentStatus(s: unknown): PaymentStatus {
  switch (s) {
    case "succeeded": return "succeeded";
    case "failed": return "failed";
    case "cancelled": return "canceled";
    case "processing": return "processing";
    case "requires_capture": case "partially_captured": case "partially_captured_and_capturable": return "authorized";
    default: return "requires_action"; // requires_customer_action, requires_payment_method, requires_confirmation, ...
  }
}

export function refundStatus(s: unknown): RefundStatus {
  return s === "succeeded" ? "succeeded" : s === "failed" ? "failed" : "pending"; // pending, review
}

export function subscriptionStatus(s: unknown): SubscriptionStatus {
  switch (s) {
    case "active": return "active";
    case "on_hold": case "past_due": return "past_due";
    case "paused": return "paused";
    case "cancelled": case "failed": case "expired": return "canceled";
    default: return "incomplete"; // pending
  }
}

/** A Dodo payment (from GET /payments/{id}, or the data of a payment webhook). `orgId` comes from the metadata we put in at checkout. */
export function toPayment(raw: Json, orgId: string): Payment {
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
    metadata: { ...stringMap(raw.metadata), ...(text(raw.checkout_session_id) ? { checkout_session_id: text(raw.checkout_session_id)! } : {}) },
  };
}

export function toRefund(raw: Json, orgId: string, fallback: { paymentId: string; amount: Money }): Refund {
  return {
    orgId,
    id: asRefundId(text(raw.refund_id) ?? ""),
    paymentId: asPaymentId(text(raw.payment_id) ?? fallback.paymentId),
    amount: raw.amount === undefined ? fallback.amount : money(raw.amount, raw.currency ?? fallback.amount.currency),
    status: refundStatus(raw.status),
    reason: text(raw.reason),
    createdAt: when(raw.created_at) ?? new Date(),
  };
}

export function toSubscription(raw: Json, orgId: string, extra: { actionUrl?: string | null } = {}): Subscription {
  return {
    orgId,
    id: asSubscriptionId(text(raw.subscription_id) ?? ""),
    customerId: asCustomerId(text(obj(raw.customer).customer_id) ?? ""),
    planId: asPlanId(text(raw.product_id) ?? ""),
    status: subscriptionStatus(raw.status),
    currentPeriodEnd: when(raw.next_billing_date),
    cancelAtPeriodEnd: raw.cancel_at_next_billing_date === true,
    actionUrl: extra.actionUrl ?? null,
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
