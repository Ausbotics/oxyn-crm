"use client";

import { authClient } from "@/lib/client/auth-client";

export async function viewAs(userId: string, orgId?: string): Promise<string | null> {
  const { error } = await authClient.admin.impersonateUser({ userId }).catch(() => ({ error: { message: "offline" } }));
  if (error) return "Couldn't open the app as them. Please try again.";
  if (orgId) await authClient.organization.setActive({ organizationId: orgId }).catch(() => null);
  window.location.assign("/");
  return null;
}
