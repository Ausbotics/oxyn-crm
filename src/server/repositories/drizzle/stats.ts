import { and, desc, eq, gte, isNotNull, isNull, lt, ne, sql, type SQL } from "drizzle-orm";
import { alias, unionAll } from "drizzle-orm/pg-core";
import type { Db } from "@/db";
import { emails, leadInteractions, leads, organizations } from "@/db/schema";
import type { FollowThroughRecord, OwnerCountsRecord, OwnerTotalsRecord, OwnerSummaryRecord, SentEmailRecord, StatsRepository } from "../contracts/stats";
import { forLeadSql } from "./email-parts/shared";
import { followUpDue, followUpUpcoming } from "./shared/follow-up-due";

const n = (where: SQL) => sql<number>`(count(*) filter (where ${where}))::int`;

const localDay = (zone: string): SQL => sql`(${leadInteractions.happenedAt} at time zone ${zone})::date`;

const ZONE_TTL = 5 * 60_000;
const zoneCache = new Map<string, { zone: string; at: number }>();

export class DrizzleStatsRepository implements StatsRepository {
  constructor(private readonly db: Db) {}

  private async zone(orgId: string): Promise<string> {
    const hit = zoneCache.get(orgId);
    if (hit && Date.now() - hit.at < ZONE_TTL) return hit.zone;
    const [r] = await this.db.select({ tz: organizations.timezone }).from(organizations).where(eq(organizations.id, orgId)).limit(1);
    let zone = r?.tz || "UTC";
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: zone });
    } catch {
      zone = "UTC";
    }
    zoneCache.set(orgId, { zone, at: Date.now() });
    return zone;
  }

  async ownerSummary(orgId: string, ownerId: string): Promise<OwnerSummaryRecord> {
    const in30: SQL = sql`${emails.sentAt} >= now() - interval '30 days'`;
    const zone = await this.zone(orgId);
    const days = this.db
      .select({ at: sql<Date>`min(${leadInteractions.happenedAt})`.as("at") })
      .from(leadInteractions)
      .where(and(eq(leadInteractions.orgId, orgId), eq(leadInteractions.userId, ownerId)))
      .groupBy(leadInteractions.leadId, localDay(zone))
      .as("days");
    const [[r], [t]] = await Promise.all([
      this.db
        .select({
          sent: sql<number>`count(*)::int`,
          leadEmails: n(forLeadSql),
          sent30: n(in30),
          leadEmails30: n(sql`${in30} and ${forLeadSql}`),
          recent: sql<(number | string)[] | null>`array_agg(extract(epoch from ${emails.sentAt})::float8 order by ${emails.sentAt}) filter (where ${emails.sentAt} >= now() - interval '90 days')`,
        })
        .from(emails)
        .where(and(eq(emails.orgId, orgId), eq(emails.ownerId, ownerId), isNotNull(emails.sentAt))),
      this.db
        .select({
          n: sql<number>`count(*)::int`,
          n30: n(sql`${days.at} >= now() - interval '30 days'`),
          recent: sql<(number | string)[] | null>`array_agg(extract(epoch from ${days.at})::float8 order by ${days.at}) filter (where ${days.at} >= now() - interval '90 days')`,
        })
        .from(days),
    ]);
    const times = (a: (number | string)[] | null | undefined) => (a ?? []).map((x) => new Date(Number(x) * 1000));
    return {
      sent: Number(r?.sent ?? 0) + Number(t?.n ?? 0),
      leadEmails: Number(r?.leadEmails ?? 0),
      sent30: Number(r?.sent30 ?? 0) + Number(t?.n30 ?? 0),
      leadEmails30: Number(r?.leadEmails30 ?? 0),
      recentSends: [...times(r?.recent), ...times(t?.recent)].sort((a, b) => a.getTime() - b.getTime()),
    };
  }

  async sentEmails(orgId: string, opts: { since?: Date | null; ownerId?: string; limit?: number } = {}): Promise<SentEmailRecord[]> {
    const limit = opts.limit ?? 20000;
    const zone = await this.zone(orgId);
    const mails = this.db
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
      );
    const touches = this.db
      .select({
        ownerId: sql<string>`${leadInteractions.userId}`,
        sentAt: sql<Date | null>`min(${leadInteractions.happenedAt})`,
        forLead: sql<boolean>`false`,
        step: sql<number>`0`,
      })
      .from(leadInteractions)
      .where(and(eq(leadInteractions.orgId, orgId), isNotNull(leadInteractions.userId), opts.since ? gte(leadInteractions.happenedAt, opts.since) : undefined, opts.ownerId ? eq(leadInteractions.userId, opts.ownerId) : undefined))
      .groupBy(leadInteractions.userId, leadInteractions.leadId, localDay(zone));
    const rows = await unionAll(mails, touches).orderBy(sql`2 desc`).limit(limit);
    return rows.map((r) => ({ ownerId: r.ownerId, sentAt: new Date(r.sentAt!), forLead: Boolean(r.forLead), followUp: r.step > 1 }));
  }

  async ownerTotals(orgId: string, at: { since: Date; before: Date; since30: Date }): Promise<OwnerTotalsRecord[]> {
    const zone = await this.zone(orgId);
    const sentAt = emails.sentAt;
    const followUp = sql`${emails.step} > 1`;
    const days = this.db
      .select({ ownerId: sql<string>`${leadInteractions.userId}`.as("owner_id"), at: sql<Date>`min(${leadInteractions.happenedAt})`.as("at") })
      .from(leadInteractions)
      .where(and(eq(leadInteractions.orgId, orgId), isNotNull(leadInteractions.userId)))
      .groupBy(leadInteractions.userId, leadInteractions.leadId, localDay(zone))
      .as("days");
    const mails = this.db
      .select({
        ownerId: sql<string>`${emails.ownerId}`.as("m_owner"),
        allSent: sql<number>`count(*)::int`.as("all_sent"),
        allLeadEmails: n(forLeadSql).as("all_lead"),
        allFollowUps: n(followUp).as("all_fu"),
        sent30: n(gte(sentAt, at.since30)!).as("sent30"),
        leadEmails30: n(sql`${gte(sentAt, at.since30)} and ${forLeadSql}`).as("lead30"),
        followUps30: n(sql`${gte(sentAt, at.since30)} and ${followUp}`).as("fu30"),
        sent: n(gte(sentAt, at.since)!).as("win_sent"),
        leadEmails: n(sql`${gte(sentAt, at.since)} and ${forLeadSql}`).as("win_lead"),
        beforeSent: n(sql`${sentAt} < ${at.since} and ${sentAt} >= ${at.before}`).as("before_sent"),
        beforeLeadEmails: n(sql`${sentAt} < ${at.since} and ${sentAt} >= ${at.before} and ${forLeadSql}`).as("before_lead"),
      })
      .from(emails)
      .where(and(eq(emails.orgId, orgId), isNotNull(sentAt)))
      .groupBy(emails.ownerId)
      .as("mails");
    const touches = this.db
      .select({
        ownerId: sql<string>`${days.ownerId}`.as("t_owner"),
        all: sql<number>`count(*)::int`.as("t_all"),
        d30: n(gte(days.at, at.since30)!).as("t_d30"),
        win: n(gte(days.at, at.since)!).as("t_win"),
        before: n(sql`${days.at} < ${at.since} and ${days.at} >= ${at.before}`).as("t_before"),
      })
      .from(days)
      .groupBy(days.ownerId)
      .as("touches");
    // One round trip: emails and touchpoints are grouped separately and joined, so people with only touchpoints still count.
    const z = (v: unknown) => sql<number>`coalesce(${v}, 0)::int`;
    const rows = await this.db
      .select({
        ownerId: sql<string>`coalesce(${mails.ownerId}, ${touches.ownerId})`,
        allSent: sql<number>`(coalesce(${mails.allSent}, 0) + coalesce(${touches.all}, 0))::int`,
        allLeadEmails: z(mails.allLeadEmails),
        allFollowUps: z(mails.allFollowUps),
        sent30: sql<number>`(coalesce(${mails.sent30}, 0) + coalesce(${touches.d30}, 0))::int`,
        leadEmails30: z(mails.leadEmails30),
        followUps30: z(mails.followUps30),
        sent: sql<number>`(coalesce(${mails.sent}, 0) + coalesce(${touches.win}, 0))::int`,
        leadEmails: z(mails.leadEmails),
        beforeSent: sql<number>`(coalesce(${mails.beforeSent}, 0) + coalesce(${touches.before}, 0))::int`,
        beforeLeadEmails: z(mails.beforeLeadEmails),
      })
      .from(mails)
      .fullJoin(touches, eq(mails.ownerId, touches.ownerId));
    return rows.map((r) => ({
      ownerId: r.ownerId,
      allSent: Number(r.allSent),
      allLeadEmails: Number(r.allLeadEmails),
      allFollowUps: Number(r.allFollowUps),
      sent30: Number(r.sent30),
      leadEmails30: Number(r.leadEmails30),
      followUps30: Number(r.followUps30),
      sent: Number(r.sent),
      leadEmails: Number(r.leadEmails),
      beforeSent: Number(r.beforeSent),
      beforeLeadEmails: Number(r.beforeLeadEmails),
    }));
  }

  async countsByOwner(orgId: string, from: Date, to?: Date | null): Promise<OwnerCountsRecord[]> {
    const zone = await this.zone(orgId);
    const [rows, touches] = await Promise.all([
      this.db
        .select({ ownerId: emails.ownerId, sent: sql<number>`count(*)::int`, leadEmails: n(forLeadSql) })
        .from(emails)
        .where(and(eq(emails.orgId, orgId), gte(emails.sentAt, from), to ? lt(emails.sentAt, to) : undefined))
        .groupBy(emails.ownerId)
        .limit(1000),
      this.db
        .select({ ownerId: leadInteractions.userId, n: sql<number>`count(distinct (${leadInteractions.leadId}, ${localDay(zone)}))::int` })
        .from(leadInteractions)
        .where(and(eq(leadInteractions.orgId, orgId), isNotNull(leadInteractions.userId), gte(leadInteractions.happenedAt, from), to ? lt(leadInteractions.happenedAt, to) : undefined))
        .groupBy(leadInteractions.userId)
        .limit(1000),
    ]);
    const by = new Map(rows.map((r) => [r.ownerId, { ownerId: r.ownerId, sent: Number(r.sent), leadEmails: Number(r.leadEmails) }]));
    for (const t of touches) {
      const cur = by.get(t.ownerId!) ?? { ownerId: t.ownerId!, sent: 0, leadEmails: 0 };
      cur.sent += Number(t.n);
      by.set(t.ownerId!, cur);
    }
    return [...by.values()];
  }

  async leadTakenTimes(orgId: string, userId: string, since: Date): Promise<Date[]> {
    const rows = await this.db
      .select({ t: leads.heldAt })
      .from(leads)
      .where(and(eq(leads.orgId, orgId), eq(leads.heldBy, userId), isNotNull(leads.heldAt), gte(leads.heldAt, since)))
      .limit(500);
    return rows.flatMap((r) => (r.t ? [r.t] : []));
  }

  async followThrough(orgId: string, ownerId: string, since: Date, now: Date): Promise<FollowThroughRecord> {
    const later = alias(emails, "later");
    const chains = this.db
      .select({
        sentSteps: sql<number>`coalesce(max(${later.step}) filter (where ${later.sentAt} is not null), 1)`.as("sent_steps"),
        written: sql<number>`coalesce(max(${later.step}), 1)`.as("written"),
        // Only counted below for threads with nothing after the initiate, so the initiate is the last sent email.
        due: sql<boolean>`${followUpDue(now)}`.as("due"),
        upcoming: sql<boolean>`${followUpUpcoming(now)}`.as("upcoming"),
      })
      .from(emails)
      .leftJoin(later, and(eq(later.orgId, orgId), eq(later.threadId, emails.id), ne(later.id, emails.id)))
      .where(
        and(
          eq(emails.orgId, orgId),
          eq(emails.ownerId, ownerId),
          isNull(emails.previousEmailId),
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
