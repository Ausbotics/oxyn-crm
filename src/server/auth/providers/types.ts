import type { BetterAuthOptions } from "better-auth";

/** Who the provider says signed in, after the provider's own proof (for Google, the ID token) has been checked. */
export type VerifiedIdentity = {
  /** The provider's stable id for the person. Accounts are matched on this, never on the email. */
  subject: string;
  /** Lower-cased. */
  email: string;
  /** Only identities whose email the provider vouches for get this far. */
  emailVerified: true;
  name?: string;
};

type SocialProviders = NonNullable<BetterAuthOptions["socialProviders"]>;
export type SocialProviderId = keyof SocialProviders & string;

/**
 * One external sign-in provider. Everything provider-specific (endpoints, token checks, profile mapping) lives
 * behind this; the sign-in policy, users and sessions never look inside. Adding a provider means adding one of
 * these to the registry in ./index.ts.
 */
export interface IdentityProvider<Id extends SocialProviderId = SocialProviderId> {
  id: Id;
  /** For buttons: "Continue with <label>". */
  label: string;
  /** The Better Auth options that run this provider's OAuth flow. */
  options: NonNullable<SocialProviders[Id]>;
}

/** Any one provider, whichever it is. */
export type AnyIdentityProvider = { [K in SocialProviderId]: IdentityProvider<K> }[SocialProviderId];
