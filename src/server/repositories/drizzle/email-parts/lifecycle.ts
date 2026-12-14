import { and, eq, exists, inArray, isNotNull, isNull, ne, notExists, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { at, type Db } from "@/db";
import { emails, leads, users } from "@/db/schema";
import type { EmailLifecycle } from "../../contracts/email";
import { chainIdsOf, ownedBy, rootIdOf } from "./shared";

/** Whether the email's owner wants follow-up reminders on what they send. */
const ownerAuto = sql`coalesce((select ${users.followUpAuto} from ${users} where ${users.id} = ${emails.ownerId}), false)`;

export class DrizzleEmailLifecycle implements EmailLifecycle {
  constructor(private readonly db: Db) {}

  /**
   * Sets (or clears, with null) when an unsent email is to be sent. A scheduled email keeps no follow-up fields: they are
   * filled when it is marked sent. Clearing the time gives it back the owner's follow-up rule, as a new email gets.
   */
  async schedule(orgId: string, emailId: string, ownerId: string | null, when: Date | null): Promise<boolean> {
    const rows = await this.db
      .update(emails)
      .set(
        when
          ? { scheduledTime: when, followUpAt: null, followUpIf: null, followUpDoneAt: null }
          : { scheduledTime: null, followUpIf: sql`CASE WHEN ${emails.type} <> 'close' AND ${ownerAuto} THEN 'always' ELSE NULL END` },
      )
      .where(and(ownedBy(orgId, emailId, ownerId), eq(emails.status, "draft"), isNull(emails.sentAt)))
      .returning({ id: emails.id });
    return rows.length > 0;
  }

  async markSent(
    orgId: string,
    emailId: string,
    ownerId: string | null,
    opts: { onlyDraft?: boolean } = {},
  ): Promise<string[]> {
    const db = this.db;
    const sentTime = sql`coalesce(${emails.sentAt}, ${at(new Date())})`;
    const ownersDays = sql`(select ${users.followUpDays} from ${users} where ${users.id} = ${emails.ownerId})`;
    // A scheduled email was saved with no follow-up fields: they are filled now, from the owner's setting, as at creation.
    const rule = sql`CASE WHEN ${emails.scheduledTime} is not null AND ${emails.followUpIf} is null AND ${emails.followUpDoneAt} is null AND ${emails.type} <> 'close' AND ${ownerAuto} THEN 'always' ELSE ${emails.followUpIf} END`;
    const done = db.$with("done").as(
      db
        .update(emails)
        .set({
          sentAt: sentTime,
          followUpIf: rule,
          followUpAt: sql`CASE WHEN ${emails.followUpAt} is null AND (${rule}) is not null AND ${emails.followUpDoneAt} is null THEN ${sentTime} + ${ownersDays} * interval '1 day' ELSE ${emails.followUpAt} END`,
          status: "sent",
        })
        .where(and(ownedBy(orgId, emailId, ownerId), opts.onlyDraft ? eq(emails.status, "draft") : undefined))
        .returning({ id: emails.id, threadId: emails.threadId, type: emails.type, sentAt: emails.sentAt, followUpAt: emails.followUpAt }),
    );
    const lead = db.$with("lead").as(
      db
        .update(leads)
        .set({ contactedAt: new Date() })
        .where(
          and(
            eq(leads.orgId, orgId),
            inArray(leads.emailId, db.select({ id: done.id }).from(done)),
            isNull(leads.contactedAt),
            isNotNull(leads.heldAt),
          ),
        )
        .returning({ id: leads.id }),
    );
    const rows = await db
      .with(done, lead)
      .select({ id: done.id, threadId: done.threadId, type: done.type, sentAt: done.sentAt, followUpAt: done.followUpAt })
      .from(done);
    for (const r of rows) if (r.threadId) await this.followedUp(orgId, r.id, r.threadId, r.type, r.sentAt!, r.followUpAt);
    return rows.map((r) => r.id);
  }

  /**
   * A follow-up or close was sent: the email before it points at it and its reminder is done, and the chain's initiate email takes the
   * follow-up's next follow-up time (or is done, after a close, a reply, or with no follow-up asked for).
   * Only the first time it is marked sent: marking it sent again changes nothing.
   */
  private async followedUp(orgId: string, id: string, parentId: string, type: string, sentAt: Date, next: Date | null): Promise<void> {
    const linked = await this.db
      .update(emails)
      .set({
        followUpEmailId: id,
        followUpDoneAt: sql`CASE WHEN ${emails.followUpAt} is null THEN ${emails.followUpDoneAt} ELSE coalesce(${emails.followUpDoneAt}, ${sentAt.toISOString()}::timestamptz) END`,
      })
      .where(and(eq(emails.orgId, orgId), eq(emails.id, parentId), or(isNull(emails.followUpEmailId), ne(emails.followUpEmailId, id))))
      .returning({ id: emails.id });
    if (linked.length === 0) return;
    const replied = sql`exists (select 1 from ${emails} r where r.org_id = ${orgId} and r.id in ${chainIdsOf(orgId, id)} and r.replied_at is not null)`;
    const reopen = type !== "close" && next !== null;
    await this.db
      .update(emails)
      .set(
        reopen
          ? {
              followUpAt: sql`CASE WHEN ${replied} THEN ${emails.followUpAt} ELSE ${next.toISOString()}::timestamptz END`,
              followUpDoneAt: sql`CASE WHEN ${replied} THEN coalesce(${emails.followUpDoneAt}, ${sentAt.toISOString()}::timestamptz) ELSE NULL END`,
            }
          : { followUpDoneAt: sql`coalesce(${emails.followUpDoneAt}, ${sentAt.toISOString()}::timestamptz)` },
      )
      .where(and(eq(emails.orgId, orgId), sql`${emails.id} = ${rootIdOf(orgId, id)}`, eq(emails.type, "initiate")));
  }

  async markNotSent(
    orgId: string,
    emailId: string,
    ownerId: string | null,
  ): Promise<string[]> {
    const db = this.db;
    const done = db.$with("done").as(
      db
        .update(emails)
        .set({
          sentAt: null,
          status: "draft",
          followUpAt: sql`CASE WHEN ${emails.followUpDoneAt} is null THEN NULL ELSE ${emails.followUpAt} END`,
        })
        .where(ownedBy(orgId, emailId, ownerId))
        .returning({ id: emails.id, threadId: emails.threadId }),
    );
    const lead = db.$with("lead").as(
      db
        .update(leads)
        .set({ contactedAt: null, heldAt: new Date() })
        .where(
          and(
            eq(leads.orgId, orgId),
            inArray(leads.emailId, db.select({ id: done.id }).from(done)),
            isNotNull(leads.contactedAt),
          ),
        )
        .returning({ id: leads.id }),
    );
    const rows = await db.with(done, lead).select({ id: done.id, threadId: done.threadId }).from(done);
    // Back to a draft: the email before it no longer points at it.
    for (const r of rows) {
      if (!r.threadId) continue;
      await db
        .update(emails)
        .set({ followUpEmailId: null })
        .where(and(eq(emails.orgId, orgId), eq(emails.id, r.threadId), eq(emails.followUpEmailId, r.id)));
    }
    return rows.map((r) => r.id);
  }

  async delete(
    orgId: string,
    emailId: string,
    ownerId: string | null,
  ): Promise<boolean> {
    const db = this.db;
    // An email that another follows on from stays: delete the later ones first.
    const child = alias(emails, "child");
    const allowed = and(
      ownedBy(orgId, emailId, ownerId),
      notExists(db.select({ one: sql`1` }).from(child).where(and(eq(child.orgId, orgId), eq(child.threadId, emailId)))),
    )!;
    const freed = db.$with("freed").as(
      db
        .update(leads)
        .set({ heldBy: null, heldAt: null, emailId: null })
        .where(
          and(
            eq(leads.orgId, orgId),
            eq(leads.emailId, emailId),
            isNull(leads.contactedAt),
            exists(
              db
                .select({ one: sql`1` })
                .from(emails)
                .where(allowed),
            ),
          ),
        )
        .returning({ id: leads.id }),
    );
    const gone = db
      .$with("gone")
      .as(db.delete(emails).where(allowed).returning({ id: emails.id }));
    const rows = await db.with(freed, gone).select({ id: gone.id }).from(gone);
    return rows.length > 0;
  }
}
