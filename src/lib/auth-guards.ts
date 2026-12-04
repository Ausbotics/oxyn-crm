import { redirect } from "next/navigation";
import { getViewer } from "./auth-session";
import type { User, Viewer } from "./auth-types";

/**
 * Pages inside the app. Not signed in: to sign in. Signed in without an organization:
 * the platform super admin goes to the platform console, everyone else to "create your organization".
 */
export async function requireUser(): Promise<User> {
  const v = await getViewer();
  if (!v) redirect("/login");
  if (!v.orgId) redirect(v.platformRole === "superadmin" ? "/admin" : "/signup/organization");
  return v as User;
}

/** Owners and admins of the current organization. */
export async function requireAdmin(): Promise<User> {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/");
  return user;
}

/** The owner (the organization's super admin). */
export async function requireOwner(): Promise<User> {
  const user = await requireUser();
  if (user.orgRole !== "owner") redirect("/");
  return user;
}

/** The platform super admin (from SUPERADMIN_EMAIL), whatever organization is open. */
export async function requireSuperAdmin(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/login");
  if (v.platformRole !== "superadmin") redirect("/");
  return v;
}

/** Signed in at all (organization or not). */
export async function requireViewer(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/login");
  return v;
}
