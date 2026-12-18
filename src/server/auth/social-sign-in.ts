import "server-only";
import { addOAuthServerContext, APIError, getOAuthState } from "better-auth/api";
import type { GenericEndpointContext } from "better-auth";
import * as z from "zod";
import { TERMS_VERSION } from "@/lib/legal";
import { safeNext } from "@/lib/safe-next";
import type { Repositories } from "@/server/repositories";
import { dropResetLinks } from "./reset-links";

/**
 * The rules for signing in through any external provider (Google today). Nothing here knows which provider it
 * is: providers live in ./providers, and this decides what their verified identities may do to users and
 * sessions.
 */

const CREDENTIAL = "credential";
const SERVER_CONTEXT_KEY = "oxynSignUp";

/** True while Better Auth is finishing a provider redirect (GET /callback/:provider). */
export const isProviderCallback = (path: string | undefined) => typeof path === "string" && path.startsWith("/callback/");

const sitePath = z
  .string()
  .max(2048)
  .refine((v) => safeNext(v) === v, { message: "must be a path on this site" });

function signInBodySchema(providerIds: [string, ...string[]]) {
  return z
    .object({
      provider: z.enum(providerIds),
      callbackURL: sitePath,
      newUserCallbackURL: sitePath.optional(),
      errorCallbackURL: sitePath,
      requestSignUp: z.boolean().optional(),
      additionalData: z.object({ termsVersion: z.string().max(32) }).strict().optional(),
      loginHint: z.email().max(254).optional(),
      // Only the redirect flow is offered: no ID tokens from the browser, no extra scopes.
      idToken: z.never({ error: "is not accepted" }).optional(),
      scopes: z.never({ error: "is not accepted" }).optional(),
    })
    // The MCP sign-in adds its signed oauth_query; anything else unknown is ignored, not trusted.
    .loose();
}

/**
 * Before hook for POST /sign-in/social. Checks the whole request, and for a sign-up checks the terms were
 * agreed, then carries that agreement through the redirect in server-held state (the client can't forge it).
 */
export async function checkSocialSignInRequest(body: unknown, providerIds: string[]): Promise<void> {
  if (providerIds.length === 0)
    throw new APIError("NOT_FOUND", { message: "Signing in with another service isn't set up here.", code: "PROVIDER_NOT_ENABLED" });
  const parsed = signInBodySchema(providerIds as [string, ...string[]]).safeParse(body);
  if (!parsed.success) {
    // Field names only; values (URLs, hints) are not echoed back.
    const fields = [...new Set(parsed.error.issues.map((i) => String(i.path[0] ?? "body")))].join(", ");
    throw new APIError("BAD_REQUEST", { message: `This sign-in request isn't valid (${fields}).`, code: "INVALID_SIGN_IN_REQUEST" });
  }
  if (parsed.data.requestSignUp) {
    if (parsed.data.additionalData?.termsVersion !== TERMS_VERSION)
      throw new APIError("BAD_REQUEST", {
        message: "Agree to the Terms of Service and Privacy Policy to create an account.",
        code: "TERMS_NOT_ACCEPTED",
      });
    await addOAuthServerContext({ [SERVER_CONTEXT_KEY]: { termsVersion: TERMS_VERSION } });
  }
}

async function signUpTermsFromState(): Promise<string | undefined> {
  const ctx = (await getOAuthState())?.serverContext?.[SERVER_CONTEXT_KEY];
  const parsed = z.object({ termsVersion: z.string() }).safeParse(ctx);
  return parsed.success ? parsed.data.termsVersion : undefined;
}

/**
 * databaseHooks.user.create.before, for accounts made by a provider callback. Returns undefined for any other
 * kind of sign-up. A provider account is only made from the sign-up page, with the terms agreed and an email
 * the provider has verified.
 */
export async function providerSignUpData<U extends { emailVerified?: boolean | null }>(
  user: U,
  context: GenericEndpointContext | null,
): Promise<{ data: U & { termsVersion: string; termsAcceptedAt: Date } } | undefined> {
  if (!isProviderCallback(context?.path)) return undefined;
  if (user.emailVerified !== true)
    throw new APIError("FORBIDDEN", { message: "Your email address isn't confirmed by that service.", code: "EMAIL_NOT_VERIFIED" });
  const termsVersion = await signUpTermsFromState();
  if (termsVersion !== TERMS_VERSION)
    throw new APIError("FORBIDDEN", {
      message: "Agree to the Terms of Service and Privacy Policy to create an account.",
      code: "TERMS_NOT_ACCEPTED",
    });
  return { data: { ...user, termsVersion, termsAcceptedAt: new Date() } };
}

type AccountRow = {
  userId: string;
  providerId: string;
  accessToken?: string | null;
  refreshToken?: string | null;
  idToken?: string | null;
  accessTokenExpiresAt?: Date | null;
  refreshTokenExpiresAt?: Date | null;
};

/**
 * Providers are used to prove who someone is, nothing more, so their tokens are never stored: a token that
 * isn't kept can't leak from the database or a backup.
 */
export function withoutProviderTokens<A extends Partial<AccountRow>>(account: A): A {
  if (!account.providerId || account.providerId === CREDENTIAL) return account;
  return {
    ...account,
    accessToken: null,
    refreshToken: null,
    idToken: null,
    accessTokenExpiresAt: null,
    refreshTokenExpiresAt: null,
  };
}

/**
 * databaseHooks.account.create.before. Linking a provider to an account that exists already happens only when
 * the provider vouches for the email (Better Auth checks that: no provider is "trusted" without it).
 *
 * When the existing account's own email was never confirmed, whoever made it might not own the address: anyone
 * can sign up with someone else's email and a password of their choosing. The provider has now proved who owns
 * it, so everything the earlier sign-up could still use is cut off before the link is made: its password, its
 * reset links and every session. The owner signs in with the provider from now on, and can get a new password
 * through a reset link.
 */
export function linkGuard(repos: Repositories) {
  return async (account: AccountRow, context: GenericEndpointContext | null): Promise<void> => {
    if (account.providerId === CREDENTIAL || !isProviderCallback(context?.path)) return;
    if (!context) throw new APIError("INTERNAL_SERVER_ERROR", { message: "Couldn't link that sign-in. Try again." });
    const adapter = context.context.internalAdapter;
    const user = await adapter.findUserById(account.userId);
    if (!user) return;
    const existing = await adapter.findAccounts(user.id);
    // No accounts yet: this callback just made the user (with a confirmed email). Nothing to link onto.
    if (existing.length === 0) return;
    if (user.emailVerified) return recordLink(repos, account, false);

    const credentials = existing.filter((a) => a.providerId === CREDENTIAL);
    await adapter.deleteUserSessions(user.id);
    for (const c of credentials) await adapter.deleteAccount(c.id);
    await dropResetLinks(repos.resetLinks, user.id);
    await recordLink(repos, account, credentials.length > 0);
  };
}

async function recordLink(repos: Repositories, account: AccountRow, passwordRemoved: boolean): Promise<void> {
  await repos.audit.record({
    orgId: null,
    actorId: account.userId,
    action: "auth.account_linked",
    targetType: "user",
    targetId: account.userId,
    meta: { provider: account.providerId, passwordRemoved },
  });
}
