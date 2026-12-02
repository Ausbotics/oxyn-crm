import "server-only";
import type { Repositories } from "@/server/repositories";
import type { DueFollowUpRecord, LeadTakenRecord } from "@/server/repositories/contracts/insights";
import type { SentEmailRecord } from "@/server/repositories/contracts/stats";
import type { Ctx } from "./base";

const DAY = 86_400_000;
/** In the address, ?user=everyone means the whole team added together (owners and admins only). */
export const EVERYONE = "everyone";

export type InsightsPerson = { id: string; name: string; role: "admin" | "user" };

export type InsightsView = {
  /** True for organization owners and admins: they may look at teammates and at everyone together. */
  canSeeTeam: boolean;
  /** The active team, for the picker. Empty unless `canSeeTeam`. */
  people: InsightsPerson[];
  /** Whose numbers these are: a person's id, or EVERYONE. */
  viewing: string;
  /** The person being looked at (the viewer when looking at everyone). */
  person: { id: string; name: string };
  /**
   * Emails sent in the last 30 days (for the person, or for every active member together), newest first.
   * Each has who sent it, when, whether it was for a lead from the lead list, and whether it was a follow-up,
   * so the page can count by day, by person, by hour and weekday of sending, leads contacted and follow-ups.
   */
  sent: SentEmailRecord[];
  /** When the person took leads from the lead list in the last 30 days (empty when looking at everyone). */
  leadsTaken: Date[];
  /**
   * Leads taken from the list in the last 30 days (by the person, or by every active member together),
   * with how far each got: emailed, followed up. For the lead pipeline.
   */
  pipeline: LeadTakenRecord[];
  /**
   * Follow-up reminders on the person's (or every active member's) sent emails that came due in the last 30 days,
   * with what happened next. For follow-through.
   */
  followUpsDue: DueFollowUpRecord[];
  /** Looking at everyone only: leads in the list that nobody holds or has emailed right now. Null otherwise. */
  openLeads: number | null;
  /** The moment these numbers were read: work out "recent", "not due yet" and "holding" against this same time. */
  asOf: Date;
};

/**
 * The Insights page: what was done over the last 30 days (emails sent, leads contacted, follow-ups), in one organization.
 * Everyone sees their own. Only owners and admins can see a teammate's, or the whole team together;
 * that rule lives here, so a hand-typed address can never show someone else's numbers.
 */
export class InsightsService {
  constructor(private readonly repos: Repositories) {}

  static canSeeTeam(ctx: Ctx): boolean {
    return ctx.orgRole === "owner" || ctx.orgRole === "admin";
  }

  /** `asked` is the ?user= value from the address: "", a person's id, or EVERYONE. */
  async view(ctx: Ctx, asked: string): Promise<InsightsView> {
    const now = new Date();
    const since = new Date(now.getTime() - 30 * DAY);
    const canSeeTeam = InsightsService.canSeeTeam(ctx);
    const me = { id: ctx.userId, name: ctx.userName };
    const { stats, insights } = this.repos;

    if (!canSeeTeam) {
      const [sent, leadsTaken, pipeline, followUpsDue] = await Promise.all([
        stats.sentEmails(ctx.orgId, { since, ownerId: ctx.userId }),
        stats.leadTakenTimes(ctx.orgId, ctx.userId, since),
        insights.leadsTakenSince(ctx.orgId, { since, holderIds: [ctx.userId], now }),
        insights.followUpsDue(ctx.orgId, { from: since, to: now, ownerIds: [ctx.userId] }),
      ]);
      return { canSeeTeam, people: [], viewing: ctx.userId, person: me, sent, leadsTaken, pipeline, followUpsDue, openLeads: null, asOf: now };
    }

    const members = await this.repos.members.listActive(ctx.orgId);
    // Owners and admins first, then by name (the order the member list already comes in).
    const people: InsightsPerson[] = members.map((m) => ({ id: m.userId, name: m.name, role: m.role === "member" ? "user" : "admin" }));

    if (asked === EVERYONE) {
      const team = new Set(people.map((p) => p.id));
      const teamIds = [...team];
      const [sent, pipeline, followUpsDue, leadCounts] = await Promise.all([
        stats.sentEmails(ctx.orgId, { since }),
        insights.leadsTakenSince(ctx.orgId, { since, holderIds: teamIds, now }),
        insights.followUpsDue(ctx.orgId, { from: since, to: now, ownerIds: teamIds }),
        this.repos.leads.counts(ctx.orgId, ctx.userId, since),
      ]);
      return {
        canSeeTeam,
        people,
        viewing: EVERYONE,
        person: me,
        sent: sent.filter((e) => team.has(e.ownerId)),
        leadsTaken: [],
        // Active members only, the same as `sent` (already asked of the database; filtered again as a belt and braces).
        pipeline: pipeline.filter((l) => team.has(l.heldBy)),
        followUpsDue: followUpsDue.filter((f) => team.has(f.ownerId)),
        openLeads: leadCounts.open,
        asOf: now,
      };
    }

    // A teammate only when they are an active member of this organization; anything else shows your own.
    const other = asked && asked !== ctx.userId ? people.find((p) => p.id === asked) : undefined;
    const person = other ? { id: other.id, name: other.name } : me;
    const [sent, leadsTaken, pipeline, followUpsDue] = await Promise.all([
      stats.sentEmails(ctx.orgId, { since, ownerId: person.id }),
      stats.leadTakenTimes(ctx.orgId, person.id, since),
      insights.leadsTakenSince(ctx.orgId, { since, holderIds: [person.id], now }),
      insights.followUpsDue(ctx.orgId, { from: since, to: now, ownerIds: [person.id] }),
    ]);
    return { canSeeTeam, people, viewing: person.id, person, sent, leadsTaken, pipeline, followUpsDue, openLeads: null, asOf: now };
  }
}
