import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements, userAc } from "better-auth/plugins/admin/access";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const COOKIE_PREFIX = "oxyn";

export const platformAc = createAccessControl(defaultStatements);
export const platformRoles = {
  superadmin: platformAc.newRole(adminAc.statements),
  user: platformAc.newRole(userAc.statements),
};

export const CLOSED_PATHS = [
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
  // Platform admin powers run only through server actions that check and audit first (src/app/admin).
  // Called over HTTP they would skip PlatformService's guards and the audit log.
  "/admin/ban-user",
  "/admin/create-user",
  "/admin/get-user",
  "/admin/has-permission",
  "/admin/impersonate-user",
  "/admin/list-user-sessions",
  "/admin/list-users",
  "/admin/remove-user",
  "/admin/revoke-user-session",
  "/admin/revoke-user-sessions",
  "/admin/set-role",
  "/admin/set-user-password",
  "/admin/stop-impersonating",
  "/admin/unban-user",
  "/admin/update-user",
  // Google is for signing in only: no linking from a signed-in page, and no reading back provider tokens
  // (they are never stored: src/server/auth/social-sign-in.ts).
  "/link-social",
  "/get-access-token",
  "/refresh-token",
  "/account-info",
  // The jwt plugin's session-to-JWT endpoint. MCP tokens come only from the OAuth flow (src/server/auth/mcp-oauth.ts).
  "/token",
];

export const PASSWORD_LENGTH = { min: 8, max: 128 };

export const RESET_LINK_TTL = DAY;
export const SESSION_TTL = 30 * DAY;
export const SESSION_REFRESH_AFTER = DAY;
export const SESSION_COOKIE_CACHE = MINUTE;
export const INVITATION_TTL = 7 * DAY;

export const RATE_RULES = {
  "/sign-in/email": { window: MINUTE, max: 10 },
  "/sign-up/email": { window: HOUR, max: 20 },
  "/sign-in/social": { window: MINUTE, max: 10 },
  "/reset-password": { window: 5 * MINUTE, max: 10 },
  "/change-password": { window: 5 * MINUTE, max: 5 },
  "/organization/accept-invitation": { window: 5 * MINUTE, max: 20 },
  // Agents connecting over MCP: anyone can register a client, so keep that cheap to refuse.
  "/oauth2/register": { window: HOUR, max: 20 },
  "/oauth2/token": { window: MINUTE, max: 30 },
  "/oauth2/consent": { window: MINUTE, max: 20 },
};

export const SIGN_IN_PER_EMAIL = { window: 15 * MINUTE, max: 10 };
