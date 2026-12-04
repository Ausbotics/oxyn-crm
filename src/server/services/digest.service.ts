import "server-only";
import { startOfDayAgoIn, startOfDayIn, startOfMonthIn } from "@/lib/org-time";
import type { DigestExtra } from "@/lib/slack";
import type { Repositories } from "@/server/repositories";

/**
 * A lead counts as gone quiet when it was emailed this many days ago and nothing has happened since. The morning digest
 * names the ones that crossed this line since the day before (so the same list isn't repeated every morning)
 * and says how many are quiet in all.
 */
export const COLD_AFTER_DAYS = 7;
const COLD_SHOWN = 5;
const DAY = 86_400_000;

/**
 * The extras of the morning digest, for one organization: leads that went quiet and how yesterday went
 * (yesterday is the organization's own calendar day). The follow-ups due come from SlackDeliveryService.dueByPerson.
 * Read-only, and only ever one organization's numbers.
 */
export class DigestService {
  constructor(private readonly repos: Repositories) {}

  async extras(orgId: string, timeZone: string, now: Date = new Date(), only?: { heldBy: string }): Promise<DigestExtra> {
    const [team, cold, counts, pipeline] = await Promise.all([
      this.repos.members.listActive(orgId),
      this.repos.leads.cold(orgId, { before: new Date(now.getTime() - COLD_AFTER_DAYS * DAY), since: new Date(now.getTime() - (COLD_AFTER_DAYS + 1) * DAY), limit: COLD_SHOWN, heldBy: only?.heldBy }),
      this.repos.stats.countsByOwner(orgId, new Date(startOfDayAgoIn(now.getTime(), 1, timeZone)), new Date(startOfDayIn(now.getTime(), timeZone))),
      this.repos.leads.pipeline(orgId, new Date(startOfMonthIn(now.getTime(), timeZone))),
    ]);
    const names = new Map(team.map((m) => [m.userId, m.name]));
    const rows = counts
      .filter((c) => names.has(c.ownerId) && c.sent > 0)
      .map((c) => ({ name: names.get(c.ownerId)!, sent: c.sent }))
      .sort((a, b) => b.sent - a.sent || a.name.localeCompare(b.name));
    return {
      cold: {
        total: cold.total,
        fresh: cold.fresh,
        afterDays: COLD_AFTER_DAYS,
        shown: cold.rows.map((l) => ({
          id: l.id,
          label: l.name?.trim() || l.email,
          company: l.company ?? null,
          days: Math.max(COLD_AFTER_DAYS, Math.floor((now.getTime() - (l.contactedAt?.getTime() ?? now.getTime())) / DAY)),
          by: l.heldBy ? (names.get(l.heldBy) ?? null) : null,
        })),
      },
      pipeline,
      yesterday: rows.length ? { total: rows.reduce((n, r) => n + r.sent, 0), rows } : null,
    };
  }
}

/** True when the digest has nothing to say besides the follow-ups. */
export const digestIsEmpty = (e: DigestExtra): boolean => !(e.cold && e.cold.fresh > 0) && !(e.yesterday && e.yesterday.total > 0);
