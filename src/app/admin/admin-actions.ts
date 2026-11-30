"use server";

/** The platform console's buttons. Each one checks the super admin twice: here and in PlatformService. */

import { revalidatePath } from "next/cache";
import { requireSuperAdmin } from "@/lib/auth";
import { service } from "@/server/services/base";
import { PlatformService } from "@/server/services/platform.service";
import { TeamError } from "@/server/services/team.service";

type Result = { error?: string };

async function run(what: string, fn: (p: PlatformService, actor: { id: string; name: string }) => Promise<unknown>): Promise<Result> {
  const me = await requireSuperAdmin();
  try {
    await fn(await service(PlatformService), { id: me.id, name: me.name });
  } catch (err) {
    if (err instanceof TeamError) return { error: err.message };
    console.error(`[openrate] platform: ${what}`, err);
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

/** Before "Open as owner": checks, notes it in the activity list, and says whose eyes to borrow. */
export async function prepareOpenAsOwner(orgId: string): Promise<Result & { userId?: string }> {
  const me = await requireSuperAdmin();
  try {
    const owner = await (await service(PlatformService)).ownerToOpen({ id: me.id, name: me.name }, orgId);
    return { userId: owner.userId };
  } catch (err) {
    if (err instanceof TeamError) return { error: err.message };
    console.error("[openrate] platform: open as owner", err);
    return { error: "Something went wrong just now. Please try again." };
  }
}

/** Before "View as": checks and notes it in the activity list. */
export async function prepareViewAs(userId: string): Promise<Result> {
  const me = await requireSuperAdmin();
  try {
    await (await service(PlatformService)).beforeImpersonate({ id: me.id, name: me.name }, userId);
    return {};
  } catch (err) {
    if (err instanceof TeamError) return { error: err.message };
    console.error("[openrate] platform: view as", err);
    return { error: "Something went wrong just now. Please try again." };
  }
}

/** A password reset link for any person (shown to the platform admin to pass on; nothing is emailed). */
export async function makeResetLinkForUser(userId: string): Promise<Result & { url?: string; expiresAt?: string }> {
  const me = await requireSuperAdmin();
  try {
    const link = await (await service(PlatformService)).resetLink({ id: me.id, name: me.name }, userId);
    return { url: link.url, expiresAt: link.expiresAt.toISOString() };
  } catch (err) {
    if (err instanceof TeamError) return { error: err.message };
    console.error("[openrate] platform: reset link", err);
    return { error: "Something went wrong just now. Please try again." };
  }
}
