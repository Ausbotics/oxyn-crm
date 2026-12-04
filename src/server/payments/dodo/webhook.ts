import { createHmac, timingSafeEqual } from "node:crypto";
import { asPaymentId, asSubscriptionId, type PaymentEvent, type RawWebhook } from "../contracts";
import { PaymentError, PaymentWebhook, type PaymentRecordStore } from "../gateway";
import { obj, text } from "./client";
import { currencyOf, toPayment, toRefund, toSubscription } from "./map";

const TOLERANCE_SECONDS = 300;

/**
 * Checks a Dodo webhook (Standard Webhooks): `webhook-signature` holds one or more "v1,<base64>" entries, each an
 * HMAC-SHA256 over "<webhook-id>.<webhook-timestamp>.<raw body>" with the endpoint's secret (`whsec_` + base64 key).
 * A timestamp more than 5 minutes away from now is refused, so an old captured request can't be replayed.
 * Pure: the clock comes in as `nowSeconds`.
 */
export function verifyStandardWebhook(raw: RawWebhook, secret: string, nowSeconds: number = Math.floor(Date.now() / 1000)): { id: string } {
  const h = (k: string) => raw.headers[k] ?? raw.headers[k.toLowerCase()];
  const id = h("webhook-id");
  const stamp = h("webhook-timestamp");
  const given = h("webhook-signature");
  if (!id || !stamp || !given) throw new PaymentError("bad_signature", "Missing webhook headers.");
  const ts = Number(stamp);
  if (!Number.isFinite(ts) || Math.abs(nowSeconds - ts) > TOLERANCE_SECONDS) throw new PaymentError("bad_signature", "The webhook is too old or too new.");
  const key = Buffer.from(secret.startsWith("whsec_") ? secret.slice(6) : secret, "base64");
  const expected = createHmac("sha256", key).update(`${id}.${stamp}.${raw.body}`).digest();
  const ok = given.split(" ").some((entry) => {
    const [version, sig] = entry.split(",");
    if (version !== "v1" || !sig) return false;
    const got = Buffer.from(sig, "base64");
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
  if (!ok) throw new PaymentError("bad_signature", "The webhook signature doesn't match.");
  return { id };
}

const SUBSCRIPTION_CHANGED = new Set(["subscription.active", "subscription.updated", "subscription.renewed", "subscription.plan_changed", "subscription.past_due", "subscription.on_hold", "subscription.paused", "subscription.unpaused"]);
const SUBSCRIPTION_ENDED = new Set(["subscription.cancelled", "subscription.expired", "subscription.failed"]);

/**
 * Dodo's webhook, turned into the app's own events. The organization comes from the `org_id` we put in each checkout's
 * metadata (or, for refunds, from the payment we saved). An event we can't tie to an organization is ignored, never guessed.
 */
export class DodoWebhook extends PaymentWebhook {
  constructor(
    private readonly store: PaymentRecordStore,
    private readonly secret: string,
  ) {
    super();
  }

  protected async verify(raw: RawWebhook): Promise<PaymentEvent | null> {
    const { id: eventId } = verifyStandardWebhook(raw, this.secret);
    let body: Record<string, unknown>;
    try {
      body = obj(JSON.parse(raw.body));
    } catch {
      throw new PaymentError("bad_signature", "The webhook isn't JSON.");
    }
    const type = text(body.type) ?? "";
    const data = obj(body.data);

    if (type === "payment.succeeded" || type === "payment.failed") {
      const orgId = text(obj(data.metadata).org_id);
      if (!orgId) return null;
      const payment = toPayment(data, orgId);
      if (!payment.id) return null;
      return { type, eventId, data: payment };
    }

    if (type === "refund.succeeded") {
      const paymentId = text(data.payment_id);
      const orgId = paymentId ? await this.store.orgOfPayment(asPaymentId(paymentId)) : null;
      if (!paymentId || !orgId) return null;
      const currency = currencyOf(data.currency ?? "INR");
      return { type: "payment.refunded", eventId, data: toRefund(data, orgId, { paymentId, amount: { amountMinor: 0, currency } }) };
    }

    if (SUBSCRIPTION_CHANGED.has(type) || SUBSCRIPTION_ENDED.has(type)) {
      const subId = text(data.subscription_id);
      const orgId = text(obj(data.metadata).org_id) ?? (subId ? await this.store.orgOfSubscription(asSubscriptionId(subId)) : null);
      if (!subId || !orgId) return null;
      const subscription = toSubscription(data, orgId);
      return { type: SUBSCRIPTION_ENDED.has(type) ? "subscription.canceled" : "subscription.updated", eventId, data: subscription };
    }
    return null;
  }

  protected alreadySeen(eventId: string): Promise<boolean> {
    return this.store.eventSeen(eventId);
  }

  protected markSeen(eventId: string): Promise<void> {
    return this.store.markEvent(eventId, "dodo");
  }
}

