import { and, desc, eq, gte, isNotNull, lt, sql, type SQL } from "drizzle-orm";
import type { Db } from "@/db";
import { emails, leads } from "@/db/schema";
import type { OwnerCountsRecord, OwnerSummaryRecord, SentEmailRecord, StatsRepository } from "../contracts/stats";
import { forLeadSql } from "./email-parts/shared";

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
    return {
      sent: Number(r?.sent ?? 0),
      leadEmails: Number(r?.leadEmails ?? 0),
      sent30: Number(r?.sent30 ?? 0),
      leadEmails30: Number(r?.leadEmails30 ?? 0),
      recentSends: (r?.recent ?? []).map((s) => new Date(Number(s) * 1000)),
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
    return rows.map((r) => ({ ownerId: r.ownerId, sentAt: r.sentAt!, forLead: Boolean(r.forLead), followUp: r.step > 1 }));
  }

  async countsByOwner(orgId: string, from: Date, to?: Date | null): Promise<OwnerCountsRecord[]> {
    const rows = await this.db
      .select({ ownerId: emails.ownerId, sent: sql<number>`count(*)::int`, leadEmails: n(forLeadSql) })
      .from(emails)
      .where(and(eq(emails.orgId, orgId), gte(emails.sentAt, from), to ? lt(emails.sentAt, to) : undefined))
      .groupBy(emails.ownerId)
      .limit(1000);
    return rows.map((r) => ({ ownerId: r.ownerId, sent: Number(r.sent), leadEmails: Number(r.leadEmails) }));
  }

  async leadTakenTimes(orgId: string, userId: string, since: Date): Promise<Date[]> {
    const rows = await this.db
      .select({ t: leads.heldAt })
      .from(leads)
      .where(and(eq(leads.orgId, orgId), eq(leads.heldBy, userId), isNotNull(leads.heldAt), gte(leads.heldAt, since)))
      .limit(500);
    return rows.flatMap((r) => (r.t ? [r.t] : []));
  }
}
