"use client";

import { createAuthClient } from "better-auth/react";
import { adminClient, organizationClient } from "better-auth/client/plugins";

/** Better Auth in the browser: sign in/up, switch organization, accept invitations. */
export const authClient = createAuthClient({
  plugins: [organizationClient(), adminClient()],
});
