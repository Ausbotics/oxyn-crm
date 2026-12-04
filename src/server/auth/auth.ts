import "server-only";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin, organization } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements, userAc } from "better-auth/plugins/admin/access";
// Better Auth's storage adapter needs the database and table objects: this file is the one place where
// sign-in is wired to storage (a composition root). All rules below go through the repositories.
import { getDb, type Db } from "@/db";
import * as schema from "@/db/schema";
import { getRepositories } from "@/server/repositories";
import type { Repositories } from "@/server/repositories";
import { hashPassword, isWeakPassword, verifyPassword, WEAK_PASSWORD_MESSAGE } from "./passwords";
import { databaseRateLimit } from "./rate-limit";
import { deliverResetLink, dropResetLinks } from "./reset-links";
import { beforeSessionCreate } from "./session-rules";
import { ensureSuperAdmin } from "./super-admin";

/**
 * Better Auth: email + password sign-in, organizations (tenants) with invitations,
 * and the platform super admin (admin plugin, role "superadmin").
 *
 * Passwords use bcrypt so accounts moved over from the old sign-in keep working.
 * The app never sends email: an invitation is a link the admin copies and shares.
 */
// Platform roles for the admin plugin: the super admin may do everything, others nothing platform-wide.
const platformAc = createAccessControl(defaultStatements);
const platformRoles = {
  superadmin: platformAc.newRole(adminAc.statements),
  user: platformAc.newRole(userAc.statements),
};

/**
 * Better Auth web addresses the app never calls from the browser. They are switched off so nobody can
 * skip the app's own rules (pausing, "only an owner can remove an admin", the activity list) by
 * calling them directly. The server still uses some of them in code (auth.api.*), which is not affected.
 */
const CLOSED_PATHS = [
  // Changing the team or the organization goes through TeamService / OrganizationService.
  "/organization/update",
  "/organization/remove-member",
  "/organization/invite-member",
  "/organization/update-member-role",
  "/organization/cancel-invitation",
  "/organization/reject-invitation",
  // Reading the team: members only see what the app's pages show them.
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
  // Name and email are changed in Settings (with its checks); reset links are made by an admin in code.
  "/update-user",
  "/request-password-reset",
];

function build(db: Db, repos: Repositories) {
  const prod = process.env.NODE_ENV === "production";
  const limiter = databaseRateLimit(repos.rateLimits);
  return betterAuth({
    appName: "OxynCRM",
    baseURL: process.env.BETTER_AUTH_URL || process.env.APP_URL || undefined,
    secret: process.env.BETTER_AUTH_SECRET || (prod ? undefined : "dev-only-secret-change-me-dev-only-secret"),
    // The local address is only trusted on your own computer, never on the live site.
    trustedOrigins: [process.env.APP_URL, process.env.BETTER_AUTH_URL, prod ? null : "http://localhost:3000"].filter(Boolean) as string[],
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
      // Reset links are shown to an admin to pass on (src/server/auth/reset-links.ts); no email is sent.
      sendResetPassword: deliverResetLink,
      resetPasswordTokenExpiresIn: 60 * 60 * 24,
      revokeSessionsOnPasswordReset: true,
      // The link just used is already spent; this ends any other reset link still waiting for the same person.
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
      cookiePrefix: "openrate",
      // SameSite=Lax: the sign-in cookie still comes along when someone opens an app link from Gmail or Slack.
      defaultCookieAttributes: prod ? { sameSite: "lax", secure: true } : { sameSite: "lax" },
    },
    // Counted in the database so every server process shares one number (see rate-limit.ts). Live site only:
    // on your own computer the app may use the live database, and a counter there could lock you out.
    rateLimit: {
      enabled: prod,
      customStorage: limiter,
      // Per internet address and path. These replace Better Auth's built-ins (3 tries per 10 seconds on sign-in, nothing on the rest).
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
        // One account can't be guessed at from many addresses at once: 10 sign-in tries per email in 15 minutes.
        if (prod && ctx.path === "/sign-in/email" && typeof body.email === "string" && body.email.trim()) {
          const { allowed } = await limiter.consume(`sign-in|${body.email.trim().toLowerCase()}`, { window: 15 * 60, max: 10 });
          if (!allowed) throw new APIError("TOO_MANY_REQUESTS", { message: "Too many sign-in tries for this email. Wait a few minutes, then try again." });
        }
        // A new password typed into the site can't be one of the few every guessing attack tries first.
        // (Only web requests: the platform admin's password from the env file is made in code, at start-up.)
        const fresh = ctx.path === "/sign-up/email" ? body.password : ctx.path === "/reset-password" || ctx.path === "/change-password" ? body.newPassword : undefined;
        if (ctx.request && typeof fresh === "string" && isWeakPassword(fresh, typeof body.email === "string" ? body.email : undefined)) {
          throw new APIError("BAD_REQUEST", { message: WEAK_PASSWORD_MESSAGE, code: "PASSWORD_TOO_WEAK" });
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
        // Deleting goes through OrganizationService (typed name + activity log); the open API route is off.
        disableOrganizationDeletion: true,
        // Invitations and role changes go through TeamService (owner/admin rules, audit). The raw API
        // routes are closed so nobody can skip those rules by calling them directly.
        organizationHooks: {
          beforeCreateInvitation: async () => {
            throw new APIError("FORBIDDEN", { message: "Invite people from the Team page." });
          },
          beforeUpdateMemberRole: async () => {
            throw new APIError("FORBIDDEN", { message: "Change roles from the Team page." });
          },
          // The invite page already says "paused", but the accept address can be called without the page.
          beforeAcceptInvitation: async ({ invitation }) => {
            if ((await (await getRepositories()).invitations.findDetail(invitation.id))?.orgSuspended) {
              throw new APIError("FORBIDDEN", { message: "This organization is paused and can't take new people right now." });
            }
          },
        },
        // No email is sent: the admin copies the invite link from the Team page.
        sendInvitationEmail: async () => {},
      }),
      admin({ ac: platformAc, roles: platformRoles, defaultRole: "user", adminRoles: ["superadmin"] }),
      nextCookies(),
    ],
  });
}

export type Auth = ReturnType<typeof build>;

const g = globalThis as unknown as { __openrateAuth?: Promise<Auth> };

/** One Better Auth instance per server process, made once the database is ready. */
export function getAuth(): Promise<Auth> {
  if (!g.__openrateAuth) {
    g.__openrateAuth = (async () => {
      const repos = await getRepositories();
      const auth = build(await getDb(), repos);
      await ensureSuperAdmin((input) => auth.api.signUpEmail(input), repos);
      return auth;
    })().catch((err) => {
      g.__openrateAuth = undefined;
      throw err;
    });
  }
  return g.__openrateAuth;
}
