/*
 * Follow-up reminders, read through the email repository (server only).
 * Nothing runs in the background: whether a reminder is "due" is worked out each time a page loads.
 *
 * A reminder is due when: it has a date that has come, it hasn't been marked done and the email was sent.
 * Always for one person inside one organization. FollowUpService has the same reads for services.
 */
import "server-only";
import type { DueItem } from "@/lib/follow-up-time";
import { service } from "@/server/services/base";
import { DUE_LIST_LIMIT, FollowUpService } from "@/server/services/follow-up.service";

export { DUE_LIST_LIMIT };

/** Who: the person and the organization they are working in (a Ctx or a User both fit). */
type Scope = { orgId: string; userId?: string; id?: string };
const who = (s: Scope) => ({ orgId: s.orgId, userId: s.userId ?? s.id ?? "" });

/** This person's due reminders in this organization, the longest overdue first. */
export async function loadDue(scope: Scope, now: Date = new Date(), limit = DUE_LIST_LIMIT): Promise<DueItem[]> {
  return (await service(FollowUpService)).due(who(scope), { now, limit });
}

/** When this person wrote follow-ups (in the last 2 days) for a reminder that had already come due. */
export async function loadOnTimeFollowUps(scope: Scope, now: Date = new Date()): Promise<string[]> {
  return (await service(FollowUpService)).onTime(who(scope), now);
}
