import { and, desc, eq, exists, gt, gte, inArray, isNotNull, isNull, lte, ne, notExists, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "@/db";
import { emails, leads } from "@/db/schema";
import type { DueFollowUpRecord, InsightsRepository, LeadTakenRecord } from "../contracts/insights";

export class DrizzleInsightsRepository implements InsightsRepository {
  constructor(private readonly db: Db) {}

  async leadsTakenSince(orgId: string, opts: { since: Date; holderIds: string[]; now?: Date; limit?: number }): Promise<LeadTakenRecord[]> {
    if (opts.holderIds.length === 0) return [];
    const now = opts.now ?? new Date();
    const later = alias(emails, "later");
    const first = alias(emails, "first");
    const closedFirst = alias(emails, "closed_first");
    const anyLater = alias(emails, "any_later");
    const followedUp = exists(
      this.db
        .select({ one: sql`1` })
        .from(later)
        .where(and(eq(later.orgId, orgId), eq(later.threadId, leads.emailId), gte(later.step, 2), isNotNull(later.sentAt))),
    );
    const notDue = exists(
      this.db
        .select({ one: sql`1` })
        .from(first)
        .where(and(eq(first.orgId, orgId), eq(first.id, leads.emailId), gt(first.followUpAt, now), isNull(first.followUpDoneAt))),
    );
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
          inArray(leads.heldBy, opts.holderIds),
          isNotNull(leads.heldAt),
          gte(leads.heldAt, opts.since),
        ),
      )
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
    const nextOf = and(
      eq(next.orgId, orgId),
      eq(next.threadId, emails.id),
    );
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
          inArray(emails.ownerId, opts.ownerIds),
          isNotNull(emails.sentAt),
          isNotNull(emails.followUpAt),
          // An initiate that has been followed up holds a copy of its chain's next time, already counted on the later email.
          or(ne(emails.type, "initiate"), isNull(emails.followUpEmailId)),
          gte(emails.followUpAt, opts.from),
          lte(emails.followUpAt, opts.to),
        ),
      )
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
