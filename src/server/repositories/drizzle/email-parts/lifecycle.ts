import { and, eq, exists, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import { at, type Db } from "@/db";
import { emails, leads, users } from "@/db/schema";
import type { EmailLifecycle } from "../../contracts/email";
import { ownedBy } from "./shared";

export class DrizzleEmailLifecycle implements EmailLifecycle {
  constructor(private readonly db: Db) {}

  /**
   * ONE statement: the email becomes sent and, if it holds a lead, that lead becomes contacted.
   * Automatic reminders: an email with a rule but no date gets the sent time plus the owner's own days.
   */
  async markSent(orgId: string, emailId: string, ownerId: string | null): Promise<string[]> {
    const db = this.db;
    const sentTime = sql`coalesce(${emails.sentAt}, ${at(new Date())})`;
    const ownersDays = sql`(select ${users.followUpDays} from ${users} where ${users.id} = ${emails.ownerId})`;
    const done = db.$with("done").as(
      db
        .update(emails)
        .set({
          sentAt: sentTime,
          followUpAt: sql`CASE WHEN ${emails.followUpAt} is null AND ${emails.followUpIf} is not null AND ${emails.followUpDoneAt} is null THEN ${sentTime} + ${ownersDays} * interval '1 day' ELSE ${emails.followUpAt} END`,
          status: "sent",
        })
        .where(ownedBy(orgId, emailId, ownerId))
        .returning({ id: emails.id }),
    );
    const lead = db.$with("lead").as(
      db
        .update(leads)
        .set({ contactedAt: new Date() })
        .where(and(eq(leads.orgId, orgId), inArray(leads.emailId, db.select({ id: done.id }).from(done)), isNull(leads.contactedAt), isNotNull(leads.heldAt)))
        .returning({ id: leads.id }),
    );
    const rows = await db.with(done, lead).select({ id: done.id }).from(done);
    return rows.map((r) => r.id);
  }

  /** ONE statement: back to a draft; a lead it had made contacted goes back to held. An unfinished reminder is cleared. */
  async markNotSent(orgId: string, emailId: string, ownerId: string | null): Promise<string[]> {
    const db = this.db;
    const done = db.$with("done").as(
      db
        .update(emails)
        .set({ sentAt: null, status: "draft", followUpAt: sql`CASE WHEN ${emails.followUpDoneAt} is null THEN NULL ELSE ${emails.followUpAt} END` })
        .where(ownedBy(orgId, emailId, ownerId))
        .returning({ id: emails.id }),
    );
    const lead = db.$with("lead").as(
      db
        .update(leads)
        .set({ contactedAt: null, heldAt: new Date() })
        .where(and(eq(leads.orgId, orgId), inArray(leads.emailId, db.select({ id: done.id }).from(done)), isNotNull(leads.contactedAt)))
        .returning({ id: leads.id }),
    );
    const rows = await db.with(done, lead).select({ id: done.id }).from(done);
    return rows.map((r) => r.id);
  }

  /** ONE statement: a lead that was only held is freed, then the email goes. A contacted lead stays contacted. */
  async delete(orgId: string, emailId: string, ownerId: string | null): Promise<boolean> {
    const db = this.db;
    const allowed = ownedBy(orgId, emailId, ownerId);
    const freed = db.$with("freed").as(
      db
        .update(leads)
        .set({ heldBy: null, heldAt: null, emailId: null })
        .where(and(eq(leads.orgId, orgId), eq(leads.emailId, emailId), isNull(leads.contactedAt), exists(db.select({ one: sql`1` }).from(emails).where(allowed))))
        .returning({ id: leads.id }),
    );
    const gone = db.$with("gone").as(db.delete(emails).where(allowed).returning({ id: emails.id }));
    const rows = await db.with(freed, gone).select({ id: gone.id }).from(gone);
    return rows.length > 0;
  }
}
