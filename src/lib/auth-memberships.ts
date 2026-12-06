import { getRepositories } from "@/server/repositories";
import type { Membership } from "./auth-types";

export async function membershipsOf(userId: string): Promise<Membership[]> {
  const rows = await (await getRepositories()).members.listForUser(userId);
  return rows.map(({ joinedAt: _joined, ...m }) => m);
}

export async function isOrgAdmin(userId: string, orgId: string): Promise<boolean> {
  const m = await (await getRepositories()).members.find(orgId, userId);
  return Boolean(m && m.active && m.role !== "member");
}
