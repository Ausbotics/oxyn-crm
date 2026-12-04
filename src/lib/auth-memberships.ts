import { getRepositories } from "@/server/repositories";
import type { Membership } from "./auth-types";

/** Every organization this person belongs to (for the organization switcher). */
export async function membershipsOf(userId: string): Promise<Membership[]> {
  const rows = await (await getRepositories()).members.listForUser(userId);
  return rows.map(({ joinedAt: _joined, ...m }) => m);
}

/** Whether this person may manage the organization (owner or admin, and not paused there). */
export async function isOrgAdmin(userId: string, orgId: string): Promise<boolean> {
  const m = await (await getRepositories()).members.find(orgId, userId);
  return Boolean(m && m.active && m.role !== "member");
}
