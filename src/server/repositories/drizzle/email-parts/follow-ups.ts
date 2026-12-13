import { and, asc, eq, gte, isNotNull, isNull, or, sql, type SQL } from "drizzle-orm";
import { followUpDue } from "../shared/follow-up-due";
import { alias } from "drizzle-orm/pg-core";
import { type Db } from "@/db";
import { emails, leads, organizations, users } from "@/db/schema";
import type { DueRecord, FollowUpRule, FollowUpStore } from "../../contracts/email";
import { lastSentOf, ownedBy, rootIdOf } from "./shared";

export class DrizzleFollowUps implements FollowUpStore {
  constructor(private readonly db: Db) {}

  async setFollowUp(orgId: string, ownerId: string, emailId: string, rule: FollowUpRule, when: Date): Promise<boolean> {
    const rows = await this.db
      .update(emails)
      .set({ followUpAt: when, followUpIf: rule, followUpDoneAt: null })
      .where(and(this.andInitiate(orgId, emailId, ownerId), isNotNull(emails.sentAt)))
      .returning({ id: emails.id });
    return rows.length > 0;
  }

  async snoozeFollowUp(orgId: string, ownerId: string, emailId: string, until: Date): Promise<boolean> {
    const rows = await this.db
      .update(emails)
      .set({ followUpAt: until, followUpDoneAt: null })
      .where(and(this.andInitiate(orgId, emailId, ownerId), isNotNull(emails.followUpAt)))
      .returning({ id: emails.id });
    return rows.length > 0;
  }

  async doneFollowUp(orgId: string, ownerId: string, emailId: string): Promise<boolean> {
    const rows = await this.db
      .update(emails)
      .set({ followUpDoneAt: new Date() })
      .where(and(this.andInitiate(orgId, emailId, ownerId), isNotNull(emails.followUpAt), isNull(emails.followUpDoneAt)))
      .returning({ id: emails.id });
    return rows.length > 0;
  }

  /**
   * The email, and the initiate email of its chain, which holds the time shown in the follow-ups list.
   * The initiate is changed only if it is the owner's own and the email is the last one sent in the chain.
   */
  private andInitiate(orgId: string, emailId: string, ownerId: string): SQL {
    const root = rootIdOf(orgId, emailId);
    return and(
      eq(emails.orgId, orgId),
      eq(emails.ownerId, ownerId),
      or(
        eq(emails.id, emailId),
        and(sql`${emails.id} = ${root}`, sql`${lastSentOf(orgId, root, "id")} = ${emailId}`),
      ),
    )!;
  }

  private dueWhere(now: Date): SQL {
    return followUpDue(now);
  }

  async listDue(orgId: string, ownerId: string, now: Date, limit: number): Promise<DueRecord[]> {
    const rows = await this.db
      .select({
        id: emails.id,
        email: emails.recipientEmail,
        name: emails.recipientName,
        subject: emails.label,
        dueAt: emails.followUpAt,
        // The follow-up goes after the last email sent in the chain; a draft already written after it is offered instead.
        parentId: sql<string>`coalesce(${lastSentOf(orgId, emails.id, "id")}, ${emails.id})`,
        step: sql<number>`coalesce(${lastSentOf(orgId, emails.id, "step")}, ${emails.step})::int`,
        draftId: sql<string | null>`(select d.id from ${emails} d where d.org_id = ${orgId} and d.thread_id = ${lastSentOf(orgId, emails.id, "id")} and d.sent_at is null limit 1)`,
      })
      .from(emails)
      .where(
        and(
          eq(emails.orgId, orgId),
          eq(emails.ownerId, ownerId),
          this.dueWhere(now),
          // Only leads you contacted from the lead list, the same ones it shows as follow-up due.
          sql`exists (select 1 from ${leads} l where l.org_id = ${orgId} and lower(l.email) = lower(${emails.recipientEmail}) and l.held_by = ${ownerId} and l.contacted_at is not null)`,
        ),
      )
      .orderBy(asc(emails.followUpAt))
      .limit(limit);
    // One per lead, like the lead list: the chain due soonest.
    const seen = new Set<string>();
    return rows.flatMap((r) => {
      const key = r.email.toLowerCase();
      if (seen.has(key)) return [];
      seen.add(key);
      return [{ ...r, dueAt: r.dueAt! }];
    });
  }

  async organizationsWithDue(now: Date): Promise<string[]> {
    const rows = await this.db
      .selectDistinct({ orgId: emails.orgId })
      .from(emails)
      .innerJoin(organizations, eq(organizations.id, emails.orgId))
      .where(and(isNull(organizations.suspendedAt), this.dueWhere(now)))
      .limit(10_000);
    return rows.map((r) => r.orgId);
  }

  async onTimeFollowUps(orgId: string, ownerId: string, since: Date): Promise<Date[]> {
    const parent = alias(emails, "parent");
    const rows = await this.db
      .select({ t: emails.createdAt })
      .from(emails)
      .innerJoin(parent, and(eq(parent.orgId, orgId), eq(parent.id, emails.threadId)))
      .where(
        and(
          eq(emails.orgId, orgId),
          eq(emails.ownerId, ownerId),
          gte(emails.step, 2),
          gte(emails.createdAt, since),
          isNotNull(parent.sentAt),
          // The initiate's time moves on with each follow-up sent, so its first due time is worked out again.
          sql`(CASE WHEN ${parent.type} = 'initiate'
            THEN CASE WHEN ${parent.followUpIf} IS NULL THEN NULL ELSE ${parent.sentAt} + (select ${users.followUpDays} from ${users} where ${users.id} = ${parent.ownerId}) * interval '1 day' END
            ELSE ${parent.followUpAt} END) <= ${emails.createdAt}`,
        ),
      )
      .limit(200);
    return rows.map((r) => r.t);
  }
}
