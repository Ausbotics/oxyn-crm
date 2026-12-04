import type { PaymentEventHandlers } from "../contracts";
import { asPaymentId } from "../contracts";
import type { PaymentRecordStore } from "../gateway";

/** What to do with each verified event: keep our own copy of it. Every write is an upsert, so a repeated event changes nothing. */
export function dodoHandlers(store: PaymentRecordStore): PaymentEventHandlers {
  const saved = async (e: { data: import("../contracts").Payment }) => {
    const session = e.data.metadata.checkout_session_id;
    // The checkout was saved under its session id until the payment got its real one.
    if (session) await store.rename(e.data.orgId, asPaymentId(session), e.data.id);
    await store.save(e.data);
  };
  return {
    "payment.succeeded": saved,
    "payment.failed": saved,
    "payment.refunded": (e) => store.saveRefund(e.data),
    "subscription.updated": (e) => store.saveSubscription(e.data),
    "subscription.canceled": (e) => store.saveSubscription(e.data),
  };
}
