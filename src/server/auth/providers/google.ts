import "server-only";
import type { GoogleProfile } from "better-auth/social-providers";
import type { GoogleOAuthConfig } from "@/env";
import { logWarn } from "@/lib/log";
import { verifyGoogleIdToken } from "./google-id-token";
import type { IdentityProvider } from "./types";

/**
 * Sign in with Google (OpenID Connect, authorization code flow).
 *
 * Better Auth runs the redirect: it makes the state and the PKCE verifier, keeps them server-side, checks the
 * state on the way back and sends the verifier with the code. This module adds what the default Google provider
 * leaves out on that path: it verifies the ID token (signature, iss, aud, exp, age) instead of only decoding it,
 * and refuses identities whose email Google hasn't verified.
 */
export function googleProvider(config: GoogleOAuthConfig): IdentityProvider<"google"> {
  return {
    id: "google",
    label: "Google",
    options: {
      clientId: config.clientId,
      clientSecret: config.clientSecret,
      // Identity only: openid + email + profile, no API scopes, no offline refresh token.
      disableDefaultScope: true,
      scope: ["openid", "email", "profile"],
      accessType: "online",
      includeGrantedScopes: false,
      prompt: "select_account",
      // A new account needs the sign-up page (and its terms), so signing in never makes one by surprise.
      disableImplicitSignUp: true,
      async getUserInfo(tokens) {
        const result = await verifyGoogleIdToken(tokens.idToken, config.clientId);
        if (!result.ok) {
          // The reason only: never the token, the claims or the email.
          logWarn(`[oxyn] Google sign-in refused: ${result.reason}`);
          return null;
        }
        const { identity } = result;
        return {
          user: { email: identity.email, emailVerified: true, name: identity.name ?? "" },
          // Better Auth reads the account id from `sub`. Only the fields above are kept; the picture is left out.
          data: { sub: identity.subject, email: identity.email, email_verified: true, name: identity.name ?? "" } as GoogleProfile,
        };
      },
    },
  };
}
