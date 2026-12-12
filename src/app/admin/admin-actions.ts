"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireSuperAdmin } from "@/lib/auth";
import { getAuth } from "@/server/auth/auth";
import { logError } from "@/lib/log";
import { service } from "@/server/services/base";
import { PlatformService } from "@/server/services/platform.service";
import { TeamError } from "@/server/services/team.service";

type Result = { error?: string };

/**
 * Start viewing the app as someone. better-auth's /admin/* HTTP endpoints are closed (see CLOSED_PATHS),
 * so this server-side call is the only way in, and it only runs after PlatformService has checked the
 * target and written the audit entry.
 */
async function startViewingAs(userId: string): Promise<void> {
  const auth = await getAuth();
  await auth.api.impersonateUser({ body: { userId }, headers: await headers() });
}

async function run(what: string, fn: (p: PlatformService, actor: { id: string; name: string }) => Promise<unknown>): Promise<Result> {
  const me = await requireSuperAdmin();
  try {
    await fn(await service(PlatformService), { id: me.id, name: me.name });
  } catch (err) {
    if (err instanceof TeamError) return { error: err.message };
    logError(`[oxyn] platform: ${what}`, err);
    return { error: "Something went wrong just now. Please try again." };
  }
  revalidatePath("/admin", "layout");
  return {};
}

export async function suspendOrganization(orgId: string, suspended: boolean): Promise<Result> {
  return run("suspend", (p, a) => p.setSuspended(a, orgId, suspended));
}

export async function deleteOrganizationForever(orgId: string, typedName: string): Promise<Result> {
  return run("delete org", (p, a) => p.deleteOrganization(a, orgId, typedName));
}

export async function banUser(userId: string, banned: boolean): Promise<Result> {
  return run("ban", (p, a) => p.setBanned(a, userId, banned));
}

export async function setPlatformRole(userId: string, role: string): Promise<Result> {
  if (role !== "superadmin" && role !== "user") return { error: "Pick platform admin or normal user." };
  return run("set role", (p, a) => p.setRole(a, userId, role));
}

export async function deleteUserForever(userId: string): Promise<Result> {
  return run("delete user", (p, a) => p.deleteUser(a, userId));
}

export async function prepareOpenAsOwner(orgId: string): Promise<Result & { userId?: string }> {
  const me = await requireSuperAdmin();
  try {
    const owner = await (await service(PlatformService)).ownerToOpen({ id: me.id, name: me.name }, orgId);
    await startViewingAs(owner.userId);
    return { userId: owner.userId };
  } catch (err) {
    if (err instanceof TeamError) return { error: err.message };
    logError("[oxyn] platform: open as owner", err);
    return { error: "Something went wrong just now. Please try again." };
  }
}

export async function prepareViewAs(userId: string): Promise<Result> {
  const me = await requireSuperAdmin();
  try {
    await (await service(PlatformService)).beforeImpersonate({ id: me.id, name: me.name }, userId);
    await startViewingAs(userId);
    return {};
  } catch (err) {
    if (err instanceof TeamError) return { error: err.message };
    logError("[oxyn] platform: view as", err);
    return { error: "Something went wrong just now. Please try again." };
  }
}

export async function makeResetLinkForUser(userId: string): Promise<Result & { url?: string; expiresAt?: string }> {
  const me = await requireSuperAdmin();
  try {
    const link = await (await service(PlatformService)).resetLink({ id: me.id, name: me.name }, userId);
    return { url: link.url, expiresAt: link.expiresAt.toISOString() };
  } catch (err) {
    if (err instanceof TeamError) return { error: err.message };
    logError("[oxyn] platform: reset link", err);
    return { error: "Something went wrong just now. Please try again." };
  }
}
