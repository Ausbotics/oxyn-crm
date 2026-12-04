import { and, desc, eq, gt, gte, isNotNull, isNull, lt, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "@/db";
import { emails, leadInteractions, leads } from "@/db/schema";
import type { FollowThroughRecord, OwnerCountsRecord, OwnerSummaryRecord, SentEmailRecord, StatsRepository } from "../contracts/stats";
import { forLeadSql } from "./email-parts/shared";
import { followUpDue } from "./shared/follow-up-due";

const n = (where: SQL) => sql<number>`(count(*) filter (where ${where}))::int`;

export class DrizzleStatsRepository implements StatsRepository {
  constructor(private readonly db: Db) {}

  async ownerSummary(orgId: string, ownerId: string): Promise<OwnerSummaryRecord> {
    const in30: SQL = sql`${emails.sentAt} >= now() - interval '30 days'`;
    const [r] = await this.db
      .select({
        sent: sql<number>`count(*)::int`,
        leadEmails: n(forLeadSql),
        sent30: n(in30),
        leadEmails30: n(sql`${in30} and ${forLeadSql}`),
        // Seconds since 1970 as plain numbers: every driver reads these the same way.
        recent: sql<(number | string)[] | null>`array_agg(extract(epoch from ${emails.sentAt})::float8 order by ${emails.sentAt}) filter (where ${emails.sentAt} >= now() - interval '90 days')`,
      })
      .from(emails)
      .where(and(eq(emails.orgId, orgId), eq(emails.ownerId, ownerId), isNotNull(emails.sentAt)));
    // A touchpoint (LinkedIn message, call, chat) counts as one activity, like a sent email.
    const touch = await this.touchpointTimes(orgId, ownerId, new Date(0));
    const day90 = Date.now() - 90 * 86_400_000;
    const day30 = Date.now() - 30 * 86_400_000;
    return {
      sent: Number(r?.sent ?? 0) + touch.length,
      leadEmails: Number(r?.leadEmails ?? 0),
      sent30: Number(r?.sent30 ?? 0) + touch.filter((t) => t.getTime() >= day30).length,
      leadEmails30: Number(r?.leadEmails30 ?? 0),
      recentSends: [...(r?.recent ?? []).map((s) => new Date(Number(s) * 1000)), ...touch.filter((t) => t.getTime() >= day90)].sort((a, b) => a.getTime() - b.getTime()),
    };
  }

  async sentEmails(orgId: string, opts: { since?: Date | null; ownerId?: string; limit?: number } = {}): Promise<SentEmailRecord[]> {
    const rows = await this.db
      .select({
        ownerId: emails.ownerId,
        sentAt: emails.sentAt,
        forLead: forLeadSql,
        step: emails.step,
      })
      .from(emails)
      .where(
        and(
          eq(emails.orgId, orgId),
          isNotNull(emails.sentAt),
          opts.since ? gte(emails.sentAt, opts.since) : undefined,
          opts.ownerId ? eq(emails.ownerId, opts.ownerId) : undefined,
        ),
      )
      .orderBy(desc(emails.sentAt))
      .limit(opts.limit ?? 20000);
    const mails = rows.map((r) => ({ ownerId: r.ownerId, sentAt: r.sentAt!, forLead: Boolean(r.forLead), followUp: r.step > 1 }));
    const touches = await this.db
      .select({ ownerId: leadInteractions.userId, at: leadInteractions.happenedAt })
      .from(leadInteractions)
      .where(and(eq(leadInteractions.orgId, orgId), isNotNull(leadInteractions.userId), opts.since ? gte(leadInteractions.happenedAt, opts.since) : undefined, opts.ownerId ? eq(leadInteractions.userId, opts.ownerId) : undefined))
      .orderBy(desc(leadInteractions.happenedAt))
      .limit(opts.limit ?? 20000);
    const all = [...mails, ...touches.map((t) => ({ ownerId: t.ownerId!, sentAt: t.at, forLead: false, followUp: false }))];
    return all.sort((a, b) => b.sentAt.getTime() - a.sentAt.getTime()).slice(0, opts.limit ?? 20000);
  }

  async countsByOwner(orgId: string, from: Date, to?: Date | null): Promise<OwnerCountsRecord[]> {
    const rows = await this.db
      .select({ ownerId: emails.ownerId, sent: sql<number>`count(*)::int`, leadEmails: n(forLeadSql) })
      .from(emails)
      .where(and(eq(emails.orgId, orgId), gte(emails.sentAt, from), to ? lt(emails.sentAt, to) : undefined))
      .groupBy(emails.ownerId)
      .limit(1000);
    const touches = await this.db
      .select({ ownerId: leadInteractions.userId, n: sql<number>`count(*)::int` })
      .from(leadInteractions)
      .where(and(eq(leadInteractions.orgId, orgId), isNotNull(leadInteractions.userId), gte(leadInteractions.happenedAt, from), to ? lt(leadInteractions.happenedAt, to) : undefined))
      .groupBy(leadInteractions.userId)
      .limit(1000);
    const by = new Map(rows.map((r) => [r.ownerId, { ownerId: r.ownerId, sent: Number(r.sent), leadEmails: Number(r.leadEmails) }]));
    for (const t of touches) {
      const cur = by.get(t.ownerId!) ?? { ownerId: t.ownerId!, sent: 0, leadEmails: 0 };
      cur.sent += Number(t.n);
      by.set(t.ownerId!, cur);
    }
    return [...by.values()];
  }

  /** When this person logged touchpoints (LinkedIn, calls, chats) on or after `since`. */
  private async touchpointTimes(orgId: string, userId: string, since: Date): Promise<Date[]> {
    const rows = await this.db
      .select({ t: leadInteractions.happenedAt })
      .from(leadInteractions)
      .where(and(eq(leadInteractions.orgId, orgId), eq(leadInteractions.userId, userId), gte(leadInteractions.happenedAt, since)))
      .limit(20000);
    return rows.map((r) => r.t);
  }

  async leadTakenTimes(orgId: string, userId: string, since: Date): Promise<Date[]> {
    const rows = await this.db
      .select({ t: leads.heldAt })
      .from(leads)
      .where(and(eq(leads.orgId, orgId), eq(leads.heldBy, userId), isNotNull(leads.heldAt), gte(leads.heldAt, since)))
      .limit(500);
    return rows.flatMap((r) => (r.t ? [r.t] : []));
  }

  /**
   * One read, two levels:
   *  chains - one row per first email (step 1, no thread id, sent on or after `since`), with its later emails (`later`,
   *           joined on thread id, which is indexed): the furthest step marked sent, the furthest step written, and
   *           whether the first email's own reminder is due or coming up at `now`. Grouped by the first email's id, so its
   *           own columns can be read directly. A chain whose first email was deleted has no step 1 and isn't counted.
   *  totals - those rows counted into the buckets.
   * The first email is the un-aliased `emails` table on purpose: the shared "due" rule (followUpDue) reads it.
   */
  async followThrough(orgId: string, ownerId: string, since: Date, now: Date): Promise<FollowThroughRecord> {
    const later = alias(emails, "later");
    const chains = this.db
      .select({
        sentSteps: sql<number>`coalesce(max(${later.step}) filter (where ${later.sentAt} is not null), 1)`.as("sent_steps"),
        written: sql<number>`coalesce(max(${later.step}), 1)`.as("written"),
        due: sql<boolean>`${followUpDue(now)}`.as("due"),
        upcoming: sql<boolean>`${and(isNotNull(emails.followUpAt), isNull(emails.followUpDoneAt), gt(emails.followUpAt, now))}`.as("upcoming"),
      })
      .from(emails)
      .leftJoin(later, and(eq(later.threadId, emails.id), eq(later.orgId, orgId)))
      .where(
        and(
          eq(emails.orgId, orgId),
          eq(emails.ownerId, ownerId),
          isNull(emails.threadId),
          eq(emails.step, 1),
          isNotNull(emails.sentAt),
          gte(emails.sentAt, since),
        ),
      )
      .groupBy(emails.id)
      .as("chains");

    const none = sql`${chains.sentSteps} = 1 and ${chains.written} = 1`;
    const [r] = await this.db
      .select({
        started: sql<number>`count(*)::int`,
        followedUp1: n(sql`${chains.sentSteps} >= 2`),
        followedUp2: n(sql`${chains.sentSteps} >= 3`),
        followedUp3: n(sql`${chains.sentSteps} >= 4`),
        drafted: n(sql`${chains.sentSteps} = 1 and ${chains.written} > 1`),
        due: n(sql`${none} and ${chains.due}`),
        upcoming: n(sql`${none} and ${chains.upcoming}`),
      })
      .from(chains);
    return {
      started: Number(r?.started ?? 0),
      followedUp1: Number(r?.followedUp1 ?? 0),
      followedUp2: Number(r?.followedUp2 ?? 0),
      followedUp3: Number(r?.followedUp3 ?? 0),
      drafted: Number(r?.drafted ?? 0),
      due: Number(r?.due ?? 0),
      upcoming: Number(r?.upcoming ?? 0),
    };
  }
}
