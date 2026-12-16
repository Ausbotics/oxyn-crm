import { DodoClient } from "./client";
import { DodoPaymentGateway, DodoSubscriptionGateway } from "./gateway";

import { env } from "@/env";
export { DodoWebhook, verifyStandardWebhook } from "./webhook";
export { dodoHandlers } from "./handlers";
export { DodoPaymentGateway, DodoSubscriptionGateway };

export function dodoFromEnv(): { payments: DodoPaymentGateway | null; subscriptions: DodoSubscriptionGateway } | null {
  const { apiKey: key, returnUrl, productId } = env.dodo;
  if (!key) return null;
  const api = new DodoClient(key);
  return { payments: productId ? new DodoPaymentGateway(api, { productId, returnUrl }) : null, subscriptions: new DodoSubscriptionGateway(api, { returnUrl }) };
}
