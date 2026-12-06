import type { PaymentEventHandlers } from "../contracts";
import { asPaymentId } from "../contracts";
import type { PaymentRecordStore } from "../gateway";

export function dodoHandlers(store: PaymentRecordStore): PaymentEventHandlers {
  const saved = async (e: { data: import("../contracts").Payment }) => {
    const session = e.data.metadata.checkout_session_id;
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
