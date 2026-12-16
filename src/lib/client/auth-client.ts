"use client";

import { createAuthClient } from "better-auth/react";
import { adminClient, inferAdditionalFields, organizationClient } from "better-auth/client/plugins";

export const authClient = createAuthClient({
  plugins: [
    organizationClient(),
    adminClient(),
    // Mirrors user.additionalFields in src/server/auth/auth.ts (sign-up sends the accepted terms version).
    inferAdditionalFields({ user: { termsVersion: { type: "string", required: false } } }),
  ],
});
