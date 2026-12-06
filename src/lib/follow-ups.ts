import "server-only";
import type { DueItem } from "@/lib/follow-up-time";
import { service } from "@/server/services/base";
import { DUE_LIST_LIMIT, FollowUpService } from "@/server/services/follow-up.service";

export { DUE_LIST_LIMIT };

type Scope = { orgId: string; userId?: string; id?: string };
const who = (s: Scope) => ({ orgId: s.orgId, userId: s.userId ?? s.id ?? "" });

export async function loadDue(scope: Scope, now: Date = new Date(), limit = DUE_LIST_LIMIT): Promise<DueItem[]> {
  return (await service(FollowUpService)).due(who(scope), { now, limit });
}

export async function loadOnTimeFollowUps(scope: Scope, now: Date = new Date()): Promise<string[]> {
  return (await service(FollowUpService)).onTime(who(scope), now);
}
