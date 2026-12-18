import "server-only";
import type { BetterAuthOptions } from "better-auth";
import { env } from "@/env";
import { googleProvider } from "./google";
import type { AnyIdentityProvider } from "./types";

export type { AnyIdentityProvider, IdentityProvider, VerifiedIdentity } from "./types";

/** Every provider with its settings in place. A provider without them is simply not offered. */
export function enabledProviders(): AnyIdentityProvider[] {
  const providers: AnyIdentityProvider[] = [];
  const google = env.googleOAuth;
  if (google) providers.push(googleProvider(google));
  return providers;
}

export function socialProvidersOption(providers: AnyIdentityProvider[]): BetterAuthOptions["socialProviders"] {
  return Object.fromEntries(providers.map((p) => [p.id, p.options]));
}

/** What the sign-in and sign-up pages may show: ids and labels, nothing secret. */
export function providerButtons(): { id: string; label: string }[] {
  return enabledProviders().map(({ id, label }) => ({ id, label }));
}
