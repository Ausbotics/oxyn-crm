import { and, desc, eq, exists, gt, gte, inArray, isNotNull, isNull, lte, notExists, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "@/db";
import { emails, leads } from "@/db/schema";
import type { DueFollowUpRecord, InsightsRepository, LeadTakenRecord } from "../contracts/insights";

/**
 * Read-only queries for the Insights page (see contracts/insights.ts).
 *
 * Both select from one table, and in a one-table select the query builder writes column names bare
 * (see forLeadSql in email-parts/shared.ts). So every reference to the outer row sits inside a subquery's
 * WHERE (where names keep their table), and the subqueries read the emails table under their own aliases.
 */
export class DrizzleInsightsRepository implements InsightsRepository {
  constructor(private readonly db: Db) {}

  async leadsTakenSince(orgId: string, opts: { since: Date; holderIds: string[]; now?: Date; limit?: number }): Promise<LeadTakenRecord[]> {
    if (opts.holderIds.length === 0) return [];
    const now = opts.now ?? new Date();
    const later = alias(emails, "later");
    const first = alias(emails, "first");
    const closedFirst = alias(emails, "closed_first");
    const anyLater = alias(emails, "any_later");
    // A later email of the lead's chain went out. Follow-ups carry the chain's first email id as thread_id.
    const followedUp = exists(
      this.db
        .select({ one: sql`1` })
        .from(later)
        .where(and(eq(later.orgId, orgId), eq(later.threadId, leads.emailId), gte(later.step, 2), isNotNull(later.sentAt))),
    );
    // The lead's first email still has a reminder waiting in the future.
    const notDue = exists(
      this.db
        .select({ one: sql`1` })
        .from(first)
        .where(and(eq(first.orgId, orgId), eq(first.id, leads.emailId), gt(first.followUpAt, now), isNull(first.followUpDoneAt))),
    );
    // The lead's first email had its reminder finished and no later email was ever written: "no follow-up needed".
    // (Writing a follow-up also finishes the reminder, which is why a later email rules this out.)
    const closed = exists(
      this.db
        .select({ one: sql`1` })
        .from(closedFirst)
        .where(
          and(
            eq(closedFirst.orgId, orgId),
            eq(closedFirst.id, leads.emailId),
            isNotNull(closedFirst.followUpDoneAt),
            notExists(this.db.select({ one: sql`1` }).from(anyLater).where(and(eq(anyLater.orgId, orgId), eq(anyLater.threadId, leads.emailId)))),
          ),
        ),
    );
    const rows = await this.db
      .select({ heldBy: leads.heldBy, heldAt: leads.heldAt, contactedAt: leads.contactedAt, followedUp, notDue, closed })
      .from(leads)
      .where(
        and(
          eq(leads.orgId, orgId),
          // In the query, not after it, so the limit below never fills up with people who aren't asked for.
          inArray(leads.heldBy, opts.holderIds),
          isNotNull(leads.heldAt),
          gte(leads.heldAt, opts.since),
        ),
      )
      // Newest first, so if the limit ever bites it is the oldest that drop off.
      .orderBy(desc(leads.heldAt))
      .limit(opts.limit ?? 20000);
    return rows.flatMap((r) =>
      r.heldBy && r.heldAt
        ? [
            {
              heldBy: r.heldBy,
              heldAt: r.heldAt,
              contactedAt: r.contactedAt,
              followedUp: Boolean(r.followedUp),
              followUpNotDue: Boolean(r.notDue),
              reminderClosed: Boolean(r.closed),
            },
          ]
        : [],
    );
  }

  async followUpsDue(orgId: string, opts: { from: Date; to: Date; ownerIds: string[]; limit?: number }): Promise<DueFollowUpRecord[]> {
    if (opts.ownerIds.length === 0) return [];
    const next = alias(emails, "next");
    // The next email of the same chain: same thread, one step on (there is never more than one).
    const nextOf = and(
      eq(next.orgId, orgId),
      sql`${next.threadId} = coalesce(${emails.threadId}, ${emails.id})`,
      sql`${next.step} = ${emails.step} + 1`,
    );
    // Seconds since 1970 as a plain number: every driver reads these the same way.
    const nextSent = this.db.select({ t: sql<number | null>`extract(epoch from min(${next.sentAt}))::float8` }).from(next).where(nextOf);
    const nextWritten = exists(this.db.select({ one: sql`1` }).from(next).where(nextOf));
    const rows = await this.db
      .select({
        ownerId: emails.ownerId,
        dueAt: emails.followUpAt,
        done: sql<boolean>`(${emails.followUpDoneAt} is not null)`,
        nextSent: sql<number | string | null>`${nextSent}`,
        nextWritten,
      })
      .from(emails)
      .where(
        and(
          eq(emails.orgId, orgId),
          // In the query, not after it, so the limit below never fills up with people who aren't asked for.
          inArray(emails.ownerId, opts.ownerIds),
          isNotNull(emails.sentAt),
          isNotNull(emails.followUpAt),
          gte(emails.followUpAt, opts.from),
          lte(emails.followUpAt, opts.to),
          // The retired "only if it hasn't been opened" rule, exactly as the due list reads it (shared/follow-up-due.ts).
          or(eq(emails.followUpIf, "always"), isNull(emails.followUpIf), eq(emails.openCount, 0)),
        ),
      )
      // Newest first, so if the limit ever bites it is the oldest that drop off.
      .orderBy(desc(emails.followUpAt))
      .limit(opts.limit ?? 20000);
    return rows.flatMap((r) =>
      r.dueAt
        ? [
            {
              ownerId: r.ownerId,
              dueAt: r.dueAt,
              nextSentAt: r.nextSent === null || r.nextSent === undefined ? null : new Date(Number(r.nextSent) * 1000),
              nextWritten: Boolean(r.nextWritten),
              done: Boolean(r.done),
            },
          ]
        : [],
    );
  }
}
