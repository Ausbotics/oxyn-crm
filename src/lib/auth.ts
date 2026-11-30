import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { OrgRole, PlatformRole } from "@/domain/types";
import { getAuth } from "@/server/auth/auth";
import { getRepositories } from "@/server/repositories";

/**
 * The signed-in person, inside their current organization.
 *
 * `role` is the person's TEAM role in the current organization, kept as "admin" | "user"
 * so every page can ask `user.role === "admin"`: owners and admins are "admin", members are "user".
 * `orgRole` is the exact organization role, `platformRole` says whether they run the whole platform.
 */
export type User = {
  id: string;
  email: string;
  name: string;
  role: "admin" | "user";
  active: boolean;
  onboardedAt: Date | null;
  orgId: string;
  orgName: string;
  orgSlug: string;
  orgRole: OrgRole;
  platformRole: PlatformRole;
  /** Set while the platform super admin is viewing the app as this person. */
  impersonatedBy: string | null;
};

/** Signed in, but maybe not (yet) in any organization. */
export type Viewer = Omit<User, "orgId" | "orgName" | "orgSlug" | "orgRole" | "role"> & {
  orgId: string | null;
  orgName: string | null;
  orgSlug: string | null;
  orgRole: OrgRole | null;
  role: "admin" | "user";
};

/** One organization the person belongs to. `suspended`: paused by the platform; `paused`: this person is paused there. */
export type Membership = { orgId: string; name: string; slug: string; role: OrgRole; suspended: boolean; paused: boolean };

/** Every organization this person belongs to (for the organization switcher). */
export async function membershipsOf(userId: string): Promise<Membership[]> {
  const rows = await (await getRepositories()).members.listForUser(userId);
  return rows.map(({ joinedAt: _joined, ...m }) => m);
}

/** A membership the person can use right now. */
const usable = (m: Membership) => !m.suspended && !m.paused;

/** Looked up once per request, even when the layout and the page both ask. */
export const getViewer = cache(async (): Promise<Viewer | undefined> => {
  const h = await headers();
  const auth = await getAuth();
  const found = await auth.api.getSession({ headers: h }).catch(() => null);
  if (!found) return undefined;

  const repos = await getRepositories();
  const [row, mine] = await Promise.all([repos.users.findById(found.user.id), membershipsOf(found.user.id)]);
  if (!row || !row.active) return undefined;

  // The organization the session has open; if that one can't be used, their first one that can.
  const session = found.session as { activeOrganizationId?: string | null; impersonatedBy?: string | null };
  const current = mine.find((m) => m.orgId === session.activeOrganizationId && usable(m)) ?? mine.find(usable) ?? null;

  return {
    id: row.id,
    email: row.email,
    name: row.name,
    active: row.active,
    onboardedAt: row.onboardedAt,
    platformRole: row.platformRole === "superadmin" ? "superadmin" : "user",
    impersonatedBy: session.impersonatedBy ?? null,
    orgId: current?.orgId ?? null,
    orgName: current?.name ?? null,
    orgSlug: current?.slug ?? null,
    orgRole: current?.role ?? null,
    role: current && current.role !== "member" ? "admin" : "user",
  };
});

/** The signed-in person in an organization, or undefined. */
export async function getUser(): Promise<User | undefined> {
  const v = await getViewer();
  if (!v || !v.orgId) return undefined;
  return v as User;
}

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

/** Whether this person may manage the organization (owner or admin, and not paused there). */
export async function isOrgAdmin(userId: string, orgId: string): Promise<boolean> {
  const m = await (await getRepositories()).members.find(orgId, userId);
  return Boolean(m && m.active && m.role !== "member");
}
