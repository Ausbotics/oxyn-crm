import { DodoClient } from "./client";
import { DodoPaymentGateway, DodoSubscriptionGateway } from "./gateway";

export { DodoWebhook, verifyStandardWebhook } from "./webhook";
export { dodoHandlers } from "./handlers";
export { DodoPaymentGateway, DodoSubscriptionGateway };

/**
 * The Dodo gateways from settings, or null when Dodo isn't set up:
 *   DODO_API_KEY       dodo_test_... or dodo_live_... (decides test or live)
 *   DODO_PRODUCT_ID    a "pay what you want" product, used for one-off payments of any amount
 *   DODO_RETURN_URL    (optional) where people land after paying
 *   DODO_WEBHOOK_SECRET  the endpoint's signing secret (whsec_...), used by /api/payments/dodo/webhook
 */
export function dodoFromEnv(): { payments: DodoPaymentGateway | null; subscriptions: DodoSubscriptionGateway } | null {
  const key = process.env.DODO_API_KEY?.trim();
  if (!key) return null;
  const api = new DodoClient(key);
  const returnUrl = process.env.DODO_RETURN_URL?.trim() || undefined;
  const productId = process.env.DODO_PRODUCT_ID?.trim();
  return { payments: productId ? new DodoPaymentGateway(api, { productId, returnUrl }) : null, subscriptions: new DodoSubscriptionGateway(api, { returnUrl }) };
}
