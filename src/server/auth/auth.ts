import "server-only";
import { createHash } from "node:crypto";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin, organization } from "better-auth/plugins";
import { db, type Db } from "@/db";
import { env } from "@/env";
import * as schema from "@/db/schema";
import { getRepositories } from "@/server/repositories";
import type { Repositories } from "@/server/repositories";
import {
  hashPassword,
  isWeakPassword,
  verifyPassword,
  WEAK_PASSWORD_MESSAGE,
} from "./passwords";
import { databaseRateLimit } from "./rate-limit";
import { deliverResetLink, dropResetLinks } from "./reset-links";
import { beforeSessionCreate } from "./session-rules";
import { ensureSuperAdmin } from "./super-admin";
import { mcpOAuthPlugins } from "./mcp-oauth";
import { enabledProviders, socialProvidersOption } from "./providers";
import {
  checkSocialSignInRequest,
  isProviderCallback,
  linkGuard,
  providerSignUpData,
  withoutProviderTokens,
} from "./social-sign-in";
import { PlanService } from "@/server/plans/plan.service";
import { TERMS_VERSION } from "@/lib/legal";
import { clientIp } from "@/lib/request";
import { logError, safeError } from "@/lib/log";
import {
  CLOSED_PATHS,
  COOKIE_PREFIX,
  INVITATION_TTL,
  PASSWORD_LENGTH,
  platformAc,
  platformRoles,
  RATE_RULES,
  RESET_LINK_TTL,
  SESSION_COOKIE_CACHE,
  SESSION_REFRESH_AFTER,
  SESSION_TTL,
  SIGN_IN_PER_EMAIL,
} from "./consts";

const RESET_PREFIX = "reset-password:";
const sha256 = (v: string) => createHash("sha256").update(v, "utf8").digest("hex");

/**
 * Verification identifiers carry the secret token (e.g. "reset-password:<token>"), so only a hash is stored.
 * The "reset-password:" prefix is kept so reset links can still be found and dropped per user.
 */
async function hashVerificationIdentifier(identifier: string): Promise<string> {
  return identifier.startsWith(RESET_PREFIX)
    ? `${RESET_PREFIX}sha256:${sha256(identifier.slice(RESET_PREFIX.length))}`
    : `sha256:${sha256(identifier)}`;
}

function build(db: Db, repos: Repositories) {
  const prod = env.isProd;
  const { secret, baseURL, trustedOrigins } = env.auth;
  const limiter = databaseRateLimit(repos.rateLimits);
  const audit = (entry: Parameters<Repositories["audit"]["record"]>[0]) => repos.audit.record(entry);
  const providers = enabledProviders();
  const providerIds = providers.map((p) => p.id);
  return betterAuth({
    appName: "OxynCRM",
    baseURL,
    secret,
    trustedOrigins,
    disabledPaths: CLOSED_PATHS,
    // Better Auth's own log lines go through the same scrubbing as ours: no emails, query values or tokens.
    logger: {
      level: prod ? "warn" : "info",
      log: (level, message, ...args) => {
        const write = level === "error" ? console.error : level === "warn" ? console.warn : console.log;
        write(`[auth] ${message}`, ...args.map((a) => safeError(a)));
      },
    },
    // A provider sign-in that fails with no page of its own to return to lands on the sign-in page with ?error=.
    onAPIError: { errorURL: "/login" },
    socialProviders: socialProvidersOption(providers),
    account: {
      accountLinking: {
        enabled: true,
        // No provider is trusted blindly: linking by email needs the provider to say the email is verified.
        trustedProviders: [],
        allowDifferentEmails: false,
        updateUserInfoOnLink: false,
        // Local emails are never confirmed here, so linking onto them is allowed, and linkGuard cuts off
        // whatever the earlier sign-up could still use (see src/server/auth/social-sign-in.ts).
        requireLocalEmailVerified: false,
      },
    },
    verification: { storeIdentifier: { hash: hashVerificationIdentifier } },
    user: {
      additionalFields: {
        termsVersion: { type: "string", required: false, input: true },
        termsAcceptedAt: { type: "date", required: false, input: false },
      },
    },
    database: drizzleAdapter(db as never, {
      provider: "pg",
      schema: {
        user: schema.users,
        session: schema.authSessions,
        account: schema.authAccounts,
        verification: schema.authVerifications,
        organization: schema.organizations,
        member: schema.members,
        invitation: schema.invitations,
        jwks: schema.authJwks,
        oauthClient: schema.oauthClients,
        oauthResource: schema.oauthResources,
        oauthClientResource: schema.oauthClientResources,
        oauthRefreshToken: schema.oauthRefreshTokens,
        oauthAccessToken: schema.oauthAccessTokens,
        oauthConsent: schema.oauthConsents,
        oauthClientAssertion: schema.oauthClientAssertions,
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_LENGTH.min,
      maxPasswordLength: PASSWORD_LENGTH.max,
      autoSignIn: true,
      password: { hash: hashPassword, verify: verifyPassword },
      sendResetPassword: deliverResetLink,
      resetPasswordTokenExpiresIn: RESET_LINK_TTL,
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: async ({ user }) => {
        await dropResetLinks(repos.resetLinks, user.id);
        await audit({ orgId: null, actorId: user.id, action: "auth.password_reset", targetType: "user", targetId: user.id });
      },
    },
    session: {
      expiresIn: SESSION_TTL,
      updateAge: SESSION_REFRESH_AFTER,
      cookieCache: { enabled: true, maxAge: SESSION_COOKIE_CACHE },
    },
    advanced: {
      cookiePrefix: COOKIE_PREFIX,
      defaultCookieAttributes: prod
        ? { sameSite: "lax", secure: true }
        : { sameSite: "lax" },
    },
    rateLimit: {
      enabled: prod,
      customStorage: limiter,
      customRules: RATE_RULES,
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        const body = (ctx.body ?? {}) as Record<string, unknown>;
        if (
          prod &&
          ctx.path === "/sign-in/email" &&
          typeof body.email === "string" &&
          body.email.trim()
        ) {
          // Keyed on email *and* IP: someone guessing at an address from their own IP only blocks
          // themselves, never the real owner signing in from elsewhere. The per-IP limit still applies.
          const ip = (ctx.headers && clientIp(ctx.headers)) || "unknown";
          const { allowed } = await limiter.consume(
            `sign-in|${body.email.trim().toLowerCase()}|${ip}`,
            SIGN_IN_PER_EMAIL,
          );
          if (!allowed)
            throw new APIError("TOO_MANY_REQUESTS", {
              message:
                "Too many sign-in tries for this email. Wait a few minutes, then try again.",
            });
        }
        if (ctx.path === "/sign-in/social" && ctx.request) {
          await checkSocialSignInRequest(ctx.body, providerIds);
        }
        if (ctx.path === "/sign-up/email" && ctx.request && body.termsVersion !== TERMS_VERSION) {
          throw new APIError("BAD_REQUEST", {
            message: "Agree to the Terms of Service and Privacy Policy to create an account.",
            code: "TERMS_NOT_ACCEPTED",
          });
        }
        const fresh =
          ctx.path === "/sign-up/email"
            ? body.password
            : ctx.path === "/reset-password" || ctx.path === "/change-password"
              ? body.newPassword
              : undefined;
        if (
          ctx.request &&
          typeof fresh === "string" &&
          isWeakPassword(
            fresh,
            typeof body.email === "string" ? body.email : undefined,
          )
        ) {
          throw new APIError("BAD_REQUEST", {
            message: WEAK_PASSWORD_MESSAGE,
            code: "PASSWORD_TOO_WEAK",
          });
        }
      }),
      // Security events for the audit log. A failure here must never break signing in.
      after: createAuthMiddleware(async (ctx) => {
        const failed = ctx.context.returned instanceof APIError;
        const body = (ctx.body ?? {}) as Record<string, unknown>;
        try {
          if (ctx.path === "/sign-in/email") {
            if (!failed && ctx.context.newSession) {
              const id = ctx.context.newSession.user.id;
              await audit({ orgId: null, actorId: id, action: "auth.sign_in", targetType: "user", targetId: id });
            } else if (failed && typeof body.email === "string") {
              // Only for real accounts, so the log doesn't fill with guessed addresses.
              const u = await repos.users.findByEmail(body.email.trim().toLowerCase());
              if (u) await audit({ orgId: null, actorId: null, action: "auth.sign_in_failed", targetType: "user", targetId: u.id });
            }
          } else if (ctx.path === "/sign-up/email" && !failed && ctx.context.newSession) {
            const id = ctx.context.newSession.user.id;
            await audit({ orgId: null, actorId: id, action: "auth.sign_up", targetType: "user", targetId: id, meta: { termsVersion: TERMS_VERSION } });
          } else if (isProviderCallback(ctx.path) && ctx.context.newSession) {
            // Sign-ups through a provider are recorded when the user is made (databaseHooks.user.create.after).
            const id = ctx.context.newSession.user.id;
            await audit({ orgId: null, actorId: id, action: "auth.sign_in", targetType: "user", targetId: id, meta: { method: ctx.params?.id } });
          } else if (ctx.path === "/change-password" && !failed && ctx.context.session) {
            const id = ctx.context.session.user.id;
            await audit({ orgId: null, actorId: id, action: "auth.password_change", targetType: "user", targetId: id });
          }
        } catch (err) {
          logError("[oxyn] could not record an auth event", err);
        }
      }),
    },
    databaseHooks: {
      session: { create: { before: beforeSessionCreate(getRepositories) } },
      user: {
        create: {
          before: async (user, context) =>
            (await providerSignUpData(user, context)) ??
            ((user as { termsVersion?: string | null }).termsVersion
              ? { data: { ...user, termsAcceptedAt: new Date() } }
              : undefined),
          after: async (user, context) => {
            if (!isProviderCallback(context?.path)) return;
            await audit({
              orgId: null,
              actorId: user.id,
              action: "auth.sign_up",
              targetType: "user",
              targetId: user.id,
              meta: { method: context?.params?.id, termsVersion: TERMS_VERSION },
            }).catch((err) => logError("[oxyn] could not record an auth event", err));
          },
        },
      },
      account: {
        create: {
          before: async (account, context) => {
            await linkGuard(repos)(account, context);
            return { data: withoutProviderTokens(account) };
          },
        },
        update: {
          before: async (account) => ({ data: withoutProviderTokens(account) }),
        },
      },
    },
    plugins: [
      organization({
        allowUserToCreateOrganization: true,
        creatorRole: "owner",
        invitationExpiresIn: INVITATION_TTL,
        cancelPendingInvitationsOnReInvite: true,
        disableOrganizationDeletion: true,
        organizationHooks: {
          beforeCreateInvitation: async () => {
            throw new APIError("FORBIDDEN", {
              message: "Invite people from the Team page.",
            });
          },
          beforeUpdateMemberRole: async () => {
            throw new APIError("FORBIDDEN", {
              message: "Change roles from the Team page.",
            });
          },
          beforeAcceptInvitation: async ({ invitation }) => {
            const repos = await getRepositories();
            const detail = await repos.invitations.findDetailById(invitation.id);
            if (detail?.orgSuspended) {
              throw new APIError("FORBIDDEN", {
                message:
                  "This organization is paused and can't take new people right now.",
              });
            }

            const full = await new PlanService(repos).roomForOneMore(
              invitation.organizationId,
            );
            if (full) {
              throw new APIError("FORBIDDEN", {
                message: `This organization has no free places right now. ${full.replace(/ An owner or admin can.*$/, "")} Ask whoever invited you to make room.`,
              });
            }
          },
        },
        sendInvitationEmail: async () => { },
      }),
      admin({
        ac: platformAc,
        roles: platformRoles,
        defaultRole: "user",
        adminRoles: ["superadmin"],
      }),
      ...mcpOAuthPlugins(repos),
      nextCookies(),
    ],
  });
}

export type Auth = ReturnType<typeof build>;

const g = globalThis as unknown as { __oxynAuth?: Promise<Auth>; __oxynAuthKey?: string };

export function getAuth(): Promise<Auth> {
  // Rebuild when the address or secret changes (an edited .env in dev), instead of keeping a stale instance.
  const { baseURL, secret } = env.auth;
  const key = `${baseURL}|${secret}`;
  if (!g.__oxynAuth || g.__oxynAuthKey !== key) {
    g.__oxynAuthKey = key;
    g.__oxynAuth = (async () => {
      const repos = await getRepositories();
      const auth = build(db, repos);
      await ensureSuperAdmin((input) => auth.api.signUpEmail(input), repos);
      return auth;
    })().catch((err) => {
      g.__oxynAuth = undefined;
      throw err;
    });
  }
  return g.__oxynAuth;
}
