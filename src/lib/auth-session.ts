import { headers } from "next/headers";
import { cache } from "react";
import { getAuth } from "@/server/auth/auth";
import { getRepositories } from "@/server/repositories";
import { membershipsOf } from "./auth-memberships";
import type { Membership, User, Viewer } from "./auth-types";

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
