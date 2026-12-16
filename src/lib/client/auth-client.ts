"use client";

import { createAuthClient } from "better-auth/react";
import { adminClient, inferAdditionalFields, organizationClient } from "better-auth/client/plugins";
import { oauthProviderClient } from "@better-auth/oauth-provider/client";

export const authClient = createAuthClient({
  plugins: [
    organizationClient(),
    // On /login and /oauth/consent during "connect an agent", passes the signed OAuth request along with sign-in.
    oauthProviderClient(),
    adminClient(),
    // Mirrors user.additionalFields in src/server/auth/auth.ts (sign-up sends the accepted terms version).
    inferAdditionalFields({ user: { termsVersion: { type: "string", required: false } } }),
  ],
});
