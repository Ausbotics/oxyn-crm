"use client";

import { authClient } from "@/lib/client/auth-client";

/** The server action has already started the view-as session; this just picks the org and opens the app. */
export async function viewAs(orgId?: string): Promise<string | null> {
  if (orgId) await authClient.organization.setActive({ organizationId: orgId }).catch(() => null);
  window.location.assign("/");
  return null;
}
