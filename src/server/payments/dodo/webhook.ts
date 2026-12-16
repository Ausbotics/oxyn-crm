import { createHmac, timingSafeEqual } from "node:crypto";
import {
  asPaymentId,
  asSubscriptionId,
  isPendingSubscriptionId,
  type Money,
  type PaymentEvent,
  type RawWebhook,
} from "../contracts";
import {
  PaymentError,
  PaymentWebhook,
  type PaymentRecordStore,
} from "../gateway";
import { obj, text, when, type Json } from "./utils";
import { currencyOf, toPayment, toRefund, toSubscription } from "./map";
import { logError } from "@/lib/log";

const TOLERANCE_SECONDS = 300;

export function verifyStandardWebhook(
  raw: RawWebhook,
  secret: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): { id: string; timestamp: number } {
  const h = (k: string) => raw.headers[k] ?? raw.headers[k.toLowerCase()];
  const id = h("webhook-id");
  const stamp = h("webhook-timestamp");
  const given = h("webhook-signature");
  if (!id || !stamp || !given)
    throw new PaymentError("bad_signature", "Missing webhook headers.");
  const ts = Number(stamp);
  if (!Number.isFinite(ts) || Math.abs(nowSeconds - ts) > TOLERANCE_SECONDS)
    throw new PaymentError(
      "bad_signature",
      "The webhook is too old or too new.",
    );
  const key = Buffer.from(
    secret.startsWith("whsec_") ? secret.slice(6) : secret,
    "base64",
  );
  const expected = createHmac("sha256", key)
    .update(`${id}.${stamp}.${raw.body}`)
    .digest();
  const ok = given.split(" ").some((entry) => {
    const [version, sig] = entry.split(",");
    if (version !== "v1" || !sig) return false;
    const got = Buffer.from(sig, "base64");
    return got.length === expected.length && timingSafeEqual(got, expected);
  });
  if (!ok)
    throw new PaymentError(
      "bad_signature",
      "The webhook signature doesn't match.",
    );
  return { id, timestamp: ts };
}

const SUBSCRIPTION_CHANGED = new Set([
  "subscription.active",
  "subscription.updated",
  "subscription.renewed",
  "subscription.plan_changed",
  "subscription.past_due",
  "subscription.on_hold",
  "subscription.paused",
  "subscription.unpaused",
]);
const SUBSCRIPTION_ENDED = new Set([
  "subscription.cancelled",
  "subscription.expired",
  "subscription.failed",
]);

const REFUND_RETRY_MS = 24 * 60 * 60 * 1000;

export class DodoWebhook extends PaymentWebhook {
  constructor(
    private readonly store: PaymentRecordStore,
    private readonly secret: string,
  ) {
    super();
  }

  protected async verify(raw: RawWebhook): Promise<PaymentEvent | null> {
    const { id: eventId, timestamp } = verifyStandardWebhook(raw, this.secret);
    let body: Record<string, unknown>;
    try {
      body = obj(JSON.parse(raw.body));
    } catch {
      throw new PaymentError("bad_signature", "The webhook isn't JSON.");
    }
    const type = text(body.type) ?? "";
    const at = when(body.timestamp) ?? new Date(timestamp * 1000);
    try {
      return await this.toEvent(type, obj(body.data), eventId, at);
    } catch (err) {
      if (!(err instanceof PaymentError) || err.code !== "provider_error")
        throw err;
      logError(`[dodo] couldn't read webhook event ${eventId} (${type}), skipping it`, err);
      await this.store.markEvent(eventId, "dodo");
      return null;
    }
  }

  private async toEvent(
    type: string,
    data: Json,
    eventId: string,
    at: Date,
  ): Promise<PaymentEvent | null> {
    if (type === "payment.succeeded" || type === "payment.failed") {
      const paymentId = text(data.payment_id);
      const subId = text(data.subscription_id);
      const orgId =
        text(obj(data.metadata).org_id) ??
        (subId
          ? await this.store.orgOfSubscription(asSubscriptionId(subId))
          : null) ??
        (paymentId
          ? await this.store.orgOfPayment(asPaymentId(paymentId))
          : null);
      if (!orgId) return null;
      const payment = toPayment(data, orgId, at);
      if (!payment.id) return null;
      return { type, eventId, data: payment };
    }

    if (type === "refund.succeeded") {
      const paymentId = text(data.payment_id);
      if (!paymentId) return null;
      const orgId =
        (await this.store.orgOfPayment(asPaymentId(paymentId))) ??
        text(obj(data.metadata).org_id);
      if (!orgId) {
        if (Date.now() - at.getTime() < REFUND_RETRY_MS)
          throw new PaymentError(
            "retry_later",
            `Refund for payment ${paymentId} we haven't saved yet.`,
          );
        console.error(
          "[dodo] refund for a payment we never saved, skipping it",
          { eventId, paymentId },
        );
        return null;
      }
      const payment = await this.store.find(orgId, asPaymentId(paymentId));
      const whole: Money = payment?.amount ?? {
        amountMinor: 0,
        currency: currencyOf(data.currency),
      };
      return {
        type: "payment.refunded",
        eventId,
        data: toRefund(data, orgId, { paymentId, amount: whole }),
      };
    }

    if (SUBSCRIPTION_CHANGED.has(type) || SUBSCRIPTION_ENDED.has(type)) {
      const subId = text(data.subscription_id);
      const orgId =
        text(obj(data.metadata).org_id) ??
        (subId
          ? await this.store.orgOfSubscription(asSubscriptionId(subId))
          : null);
      if (!subId || !orgId || isPendingSubscriptionId(subId)) return null;
      const pending = text(obj(data.metadata).pending_subscription_id);
      const replaces =
        pending && isPendingSubscriptionId(pending)
          ? asSubscriptionId(pending)
          : null;
      const subscription = { ...toSubscription(data, orgId, { at }), replaces };
      return {
        type: SUBSCRIPTION_ENDED.has(type)
          ? "subscription.canceled"
          : "subscription.updated",
        eventId,
        data: subscription,
      };
    }
    return null;
  }

  protected once(
    eventId: string,
    act: (store: PaymentRecordStore) => Promise<void>,
  ): Promise<boolean> {
    return this.store.once(eventId, "dodo", act);
  }
}
