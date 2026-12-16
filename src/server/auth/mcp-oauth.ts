import "server-only";
import { APIError } from "better-auth/api";
import { jwt } from "better-auth/plugins";
import { mcp } from "@better-auth/mcp";
import { env } from "@/env";
import type { Repositories } from "@/server/repositories";

/**
 * "Connect an agent": OAuth 2.1 for MCP clients such as Claude Code. An agent pointed at /api/mcp gets a 401 that
 * names this server, registers itself (dynamic client registration), sends the person to /login and then to
 * /oauth/consent, and gets a short-lived token bound to /api/mcp. The token carries the organization the person
 * picked (`org`); /api/mcp checks the person and that organization again on every call.
 */

export const MCP_LOGIN_PAGE = "/login";
export const MCP_CONSENT_PAGE = "/oauth/consent";

/** The MCP endpoint's own address: tokens are only valid for this audience. */
export function mcpResource(): string {
  return `${env.auth.baseURL ?? "http://localhost:3000"}/api/mcp`;
}

const SCOPES = ["openid", "profile", "email", "offline_access"];

type SessionLike = { activeOrganizationId?: string | null; impersonatedBy?: string | null };

/** The organization the person is working in, picked the same way as for the app itself (src/lib/auth-session.ts). */
async function currentOrg(repos: Repositories, userId: string, session: SessionLike): Promise<string | undefined> {
  const mine = (await repos.members.listForUser(userId)).filter((m) => !m.suspended && !m.paused);
  return (mine.find((m) => m.orgId === session.activeOrganizationId) ?? mine[0])?.orgId;
}

export function mcpOAuthPlugins(repos: Repositories) {
  return [
    // Signs the access tokens. The session-token endpoint and header it would add stay off (see CLOSED_PATHS),
    // so a browser session can never be turned into an MCP token.
    jwt({ disableSettingJwtHeader: true }),
    mcp({
      resource: mcpResource(),
      loginPage: MCP_LOGIN_PAGE,
      consentPage: MCP_CONSENT_PAGE,
      scopes: SCOPES,
      clientRegistrationDefaultScopes: SCOPES,
      // MCP clients register themselves; nothing is granted until a person approves on the consent screen.
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
      clientRegistrationDefaultApplicationType: "infer",
      accessTokenExpiresIn: 60 * 60,
      refreshTokenExpiresIn: 30 * 24 * 60 * 60,
      postLogin: {
        page: MCP_CONSENT_PAGE,
        shouldRedirect: () => false,
        // Consent, and so every token, belongs to one organization: the one open when the person approves.
        consentReferenceId: async ({ user, session }) => {
          const s = session as SessionLike;
          if (s.impersonatedBy) throw new APIError("FORBIDDEN", { message: "Agents can't be connected while you're viewing as someone else." });
          const org = await currentOrg(repos, user.id, s);
          if (!org) throw new APIError("FORBIDDEN", { message: "Join or open an organization in OxynCRM first, then connect again." });
          return org;
        },
      },
      customAccessTokenClaims: async ({ user, referenceId }) => {
        if (!user || !referenceId) return {};
        const m = await repos.members.find(referenceId, user.id);
        return m && m.active && !m.paused ? { org: referenceId } : {};
      },
    }),
  ];
}
