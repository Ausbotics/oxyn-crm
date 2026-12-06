import { DodoClient } from "./client";
import { DodoPaymentGateway, DodoSubscriptionGateway } from "./gateway";

export { DodoWebhook, verifyStandardWebhook } from "./webhook";
export { dodoHandlers } from "./handlers";
export { DodoPaymentGateway, DodoSubscriptionGateway };

export function dodoFromEnv(): { payments: DodoPaymentGateway | null; subscriptions: DodoSubscriptionGateway } | null {
  const key = process.env.DODO_API_KEY?.trim();
  if (!key) return null;
  const api = new DodoClient(key);
  const returnUrl = process.env.DODO_RETURN_URL?.trim() || undefined;
  const productId = process.env.DODO_PRODUCT_ID?.trim();
  return { payments: productId ? new DodoPaymentGateway(api, { productId, returnUrl }) : null, subscriptions: new DodoSubscriptionGateway(api, { returnUrl }) };
}
