import { headers } from "next/headers";
import { cache } from "react";
import { getAuth } from "@/server/auth/auth";
import { getRepositories } from "@/server/repositories";
import { membershipsOf } from "./auth-memberships";
import type { Membership, User, Viewer } from "./auth-types";

/** The user's row, read once per request however many components ask for it. */
export const userRow = cache(async (userId: string) =>
  (await getRepositories()).users.findById(userId),
);

const usable = (m: Membership) => !m.suspended && !m.paused;

export const getViewer = cache(async (): Promise<Viewer | undefined> => {
  const h = await headers();
  const auth = await getAuth();
  const found = await auth.api.getSession({ headers: h }).catch(() => null);
  if (!found) return undefined;

  const [row, mine] = await Promise.all([
    userRow(found.user.id),
    membershipsOf(found.user.id),
  ]);
  if (!row || !row.active) return undefined;

  const session = found.session as {
    activeOrganizationId?: string | null;
    impersonatedBy?: string | null;
  };
  const current =
    mine.find((m) => m.orgId === session.activeOrganizationId && usable(m)) ??
    mine.find(usable) ??
    null;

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

export async function getUser(): Promise<User | undefined> {
  const v = await getViewer();
  if (!v || !v.orgId) return undefined;
  return v as User;
}
