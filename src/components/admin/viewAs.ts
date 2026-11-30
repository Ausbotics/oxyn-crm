"use client";

import { authClient } from "@/lib/client/auth-client";

/**
 * Opens the app as someone else (Better Auth impersonation), optionally in one of their organizations.
 * The orange "You are viewing as" bar in the app takes the super admin back.
 */
export async function viewAs(userId: string, orgId?: string): Promise<string | null> {
  const { error } = await authClient.admin.impersonateUser({ userId }).catch(() => ({ error: { message: "offline" } }));
  if (error) return "Couldn't open the app as them. Please try again.";
  if (orgId) await authClient.organization.setActive({ organizationId: orgId }).catch(() => null);
  window.location.assign("/");
  return null;
}
