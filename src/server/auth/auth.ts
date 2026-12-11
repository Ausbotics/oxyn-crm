import "server-only";
import { betterAuth } from "better-auth";
import { dash } from "@better-auth/infra";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin, organization } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import {
  adminAc,
  defaultStatements,
  userAc,
} from "better-auth/plugins/admin/access";
import { getDb, type Db } from "@/db";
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
import { PlanService } from "@/server/plans/plan.service";

const platformAc = createAccessControl(defaultStatements);
const platformRoles = {
  superadmin: platformAc.newRole(adminAc.statements),
  user: platformAc.newRole(userAc.statements),
};

const CLOSED_PATHS = [
  "/organization/update",
  "/organization/remove-member",
  "/organization/invite-member",
  "/organization/update-member-role",
  "/organization/cancel-invitation",
  "/organization/reject-invitation",
  "/organization/get-full-organization",
  "/organization/list-members",
  "/organization/list-invitations",
  "/organization/list-user-invitations",
  "/organization/get-invitation",
  "/organization/get-active-member",
  "/organization/get-active-member-role",
  "/organization/get-organization",
  "/organization/list",
  "/organization/check-slug",
  "/organization/has-permission",
  "/update-user",
  "/request-password-reset",
];

function build(db: Db, repos: Repositories) {
  const prod = process.env.NODE_ENV === "production";
  const limiter = databaseRateLimit(repos.rateLimits);
  return betterAuth({
    appName: "OxynCRM",
    baseURL: process.env.BETTER_AUTH_URL || process.env.APP_URL || undefined,
    secret:
      process.env.BETTER_AUTH_SECRET ||
      (prod ? undefined : "dev-only-secret-change-me-dev-only-secret"),
    trustedOrigins: [
      process.env.APP_URL,
      process.env.BETTER_AUTH_URL,
      prod ? null : "http://localhost:3000",
    ].filter(Boolean) as string[],
    disabledPaths: CLOSED_PATHS,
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
      },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
      password: { hash: hashPassword, verify: verifyPassword },
      sendResetPassword: deliverResetLink,
      resetPasswordTokenExpiresIn: 60 * 60 * 24,
      revokeSessionsOnPasswordReset: true,
      onPasswordReset: async ({ user }) => {
        await dropResetLinks(repos.resetLinks, user.id);
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
      cookieCache: { enabled: true, maxAge: 60 },
    },
    advanced: {
      cookiePrefix: "oxyn",
      defaultCookieAttributes: prod
        ? { sameSite: "lax", secure: true }
        : { sameSite: "lax" },
    },
    rateLimit: {
      enabled: prod,
      customStorage: limiter,
      customRules: {
        "/sign-in/email": { window: 60, max: 10 },
        "/sign-up/email": { window: 60 * 60, max: 20 },
        "/reset-password": { window: 5 * 60, max: 10 },
        "/change-password": { window: 5 * 60, max: 5 },
        "/organization/accept-invitation": { window: 5 * 60, max: 20 },
      },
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
          const { allowed } = await limiter.consume(
            `sign-in|${body.email.trim().toLowerCase()}`,
            { window: 15 * 60, max: 10 },
          );
          if (!allowed)
            throw new APIError("TOO_MANY_REQUESTS", {
              message:
                "Too many sign-in tries for this email. Wait a few minutes, then try again.",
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
    },
    databaseHooks: {
      session: { create: { before: beforeSessionCreate(getRepositories) } },
    },
    plugins: [
      organization({
        allowUserToCreateOrganization: true,
        creatorRole: "owner",
        invitationExpiresIn: 60 * 60 * 24 * 7,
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
            if (
              (
                await (
                  await getRepositories()
                ).invitations.findDetail(invitation.id)
              )?.orgSuspended
            ) {
              throw new APIError("FORBIDDEN", {
                message:
                  "This organization is paused and can't take new people right now.",
              });
            }
            // Invites can be sent while there's room and accepted later, so check the plan's user limit again here.
            const full = await new PlanService(await getRepositories()).roomForOneMore(invitation.organizationId);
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
      dash(),
      nextCookies(),
    ],
  });
}

export type Auth = ReturnType<typeof build>;

const g = globalThis as unknown as { __oxynAuth?: Promise<Auth> };

export function getAuth(): Promise<Auth> {
  if (!g.__oxynAuth) {
    g.__oxynAuth = (async () => {
      const repos = await getRepositories();
      const auth = build(await getDb(), repos);
      await ensureSuperAdmin((input) => auth.api.signUpEmail(input), repos);
      return auth;
    })().catch((err) => {
      g.__oxynAuth = undefined;
      throw err;
    });
  }
  return g.__oxynAuth;
}
