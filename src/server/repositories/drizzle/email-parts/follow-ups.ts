import { and, asc, eq, gte, isNotNull, isNull, lte, or, sql, type SQL } from "drizzle-orm";
import { followUpDue } from "../shared/follow-up-due";
import { alias } from "drizzle-orm/pg-core";
import { type Db } from "@/db";
import { emails, organizations } from "@/db/schema";
import type { DueRecord, FollowUpRule, FollowUpStore } from "../../contracts/email";
import { ownedBy } from "./shared";

export class DrizzleFollowUps implements FollowUpStore {
  constructor(private readonly db: Db) {}

  /* ---------- Follow-up reminders ---------- */

  async setFollowUp(orgId: string, ownerId: string, emailId: string, rule: FollowUpRule, when: Date): Promise<boolean> {
    const rows = await this.db
      .update(emails)
      .set({ followUpAt: when, followUpIf: rule, followUpDoneAt: null })
      .where(and(ownedBy(orgId, emailId, ownerId), isNotNull(emails.sentAt)))
      .returning({ id: emails.id });
    return rows.length > 0;
  }

  async snoozeFollowUp(orgId: string, ownerId: string, emailId: string, until: Date): Promise<boolean> {
    const rows = await this.db
      .update(emails)
      .set({ followUpAt: until, followUpDoneAt: null })
      .where(and(ownedBy(orgId, emailId, ownerId), isNotNull(emails.followUpAt)))
      .returning({ id: emails.id });
    return rows.length > 0;
  }

  async doneFollowUp(orgId: string, ownerId: string, emailId: string): Promise<boolean> {
    const rows = await this.db
      .update(emails)
      .set({ followUpDoneAt: new Date() })
      .where(and(ownedBy(orgId, emailId, ownerId), isNotNull(emails.followUpAt), isNull(emails.followUpDoneAt)))
      .returning({ id: emails.id });
    return rows.length > 0;
  }

  /** "Due": see listDue. */
  /** The shared "follow-up is due" rule (one definition for emails and leads). */
  private dueWhere(now: Date): SQL {
    return followUpDue(now);
  }

  /**
   * Due: it has a date that has come, it isn't done and the email was sent (see shared/follow-up-due.ts).
   */
  async listDue(orgId: string, ownerId: string, now: Date, limit: number): Promise<DueRecord[]> {
    const rows = await this.db
      .select({ id: emails.id, email: emails.recipientEmail, name: emails.recipientName, subject: emails.label, dueAt: emails.followUpAt, step: emails.step })
      .from(emails)
      .where(
        and(
          eq(emails.orgId, orgId),
          eq(emails.ownerId, ownerId),
          this.dueWhere(now),
        ),
      )
      .orderBy(asc(emails.followUpAt))
      .limit(limit);
    return rows.map((r) => ({ ...r, dueAt: r.dueAt! }));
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
      // The email just before this one in the chain: the first email of the chain, or the one with the step before.
      .innerJoin(parent, and(eq(parent.orgId, orgId), or(eq(parent.id, emails.threadId), eq(parent.threadId, emails.threadId)), eq(parent.step, sql`${emails.step} - 1`)))
      .where(
        and(
          eq(emails.orgId, orgId),
          eq(emails.ownerId, ownerId),
          gte(emails.step, 2),
          gte(emails.createdAt, since),
          isNotNull(parent.followUpAt),
          lte(parent.followUpAt, emails.createdAt),
        ),
      )
      .limit(200);
    return rows.map((r) => r.t);
  }
}
