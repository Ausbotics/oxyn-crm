import { and, desc, eq, exists, isNotNull, isNull, lte, notExists, or, sql, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { type Db } from "@/db";
import { emails, leads, users } from "@/db/schema";
import { LEAD_HOLD_MS } from "@/lib/leads";
import type { FollowUpRule, LastSentRecord, LeadLock, NewEmailInput, NewFollowUpInput, EmailComposer } from "../../contracts/email";
import { ownedBy } from "./shared";

export class DrizzleEmailCompose implements EmailComposer {
  constructor(private readonly db: Db) {}

  /**
   * ONE statement (the web database has no multi-step transactions):
   *  claimed    - the lead (same organization), now held by this person, only if nobody else holds or contacted it
   *  saved      - the email: from the claimed lead's address and name, or (only when the address is not in
   *               this organization's lead list at all) from the typed address
   * The notes are stored exactly as written (links in them are left alone).
   */
  async create(orgId: string, n: NewEmailInput): Promise<boolean> {
    const db = this.db;
    const cutoff = new Date(Date.now() - LEAD_HOLD_MS);
    const now = new Date();
    // lower(email) has no Drizzle operator, so these are small sql fragments.
    const sameAddress = and(eq(leads.orgId, orgId), sql`lower(${leads.email}) = ${n.recipient}`)!;
    const thisLead = n.leadId ? and(eq(leads.orgId, orgId), eq(leads.id, n.leadId))! : sameAddress;

    const claimed = db.$with("claimed").as(
      db
        .update(leads)
        .set({ heldBy: n.ownerId, heldAt: now, emailId: n.id, contactedAt: null })
        .where(
          and(
            thisLead,
            isNull(leads.contactedAt),
            or(isNull(leads.heldBy), lte(leads.heldAt, cutoff), and(eq(leads.heldBy, n.ownerId), isNull(leads.emailId))),
          ),
        )
        .returning({ email: leads.email, name: leads.name }),
    );

    // A full row for the emails table: an insert-from-select lists every column in the schema's order.
    const row = (recipientEmail: SQL<string>, recipientName: SQL<string | null>) => ({
      id: sql<string>`${n.id}::text`.as("id"),
      orgId: sql<string>`${orgId}::text`.as("orgId"),
      ownerId: sql<string>`${n.ownerId}::text`.as("ownerId"),
      token: sql<string>`${n.token}::text`.as("token"),
      recipientEmail: recipientEmail.as("recipientEmail"),
      recipientName: recipientName.as("recipientName"),
      label: sql<string | null>`${n.label}::text`.as("label"),
      status: sql<"draft">`'draft'::text`.as("status"),
      createdAt: sql<Date>`${now}::timestamptz`.as("createdAt"),
      sentAt: sql<Date | null>`NULL::timestamptz`.as("sentAt"),
      firstOpenAt: sql<Date | null>`NULL::timestamptz`.as("firstOpenAt"),
      lastOpenAt: sql<Date | null>`NULL::timestamptz`.as("lastOpenAt"),
      openCount: sql<number>`0`.as("openCount"),
      maybeCount: sql<number>`0`.as("maybeCount"),
      clickCount: sql<number>`0`.as("clickCount"),
      shareToken: sql<string | null>`NULL::text`.as("shareToken"),
      notes: sql<string | null>`${n.notes}::text`.as("notes"),
      threadId: sql<string | null>`NULL::text`.as("threadId"),
      step: sql<number>`1`.as("step"),
      followUpAt: sql<Date | null>`NULL::timestamptz`.as("followUpAt"),
      followUpIf: sql<FollowUpRule | null>`${n.followUpIf}::text`.as("followUpIf"),
      followUpDoneAt: sql<Date | null>`NULL::timestamptz`.as("followUpDoneAt"),
    });

    const wasClaimed = exists(db.select({ one: sql`1` }).from(claimed));
    const notInList = n.leadId ? sql`false` : notExists(db.select({ one: sql`1` }).from(leads).where(sameAddress));
    const saved = db.$with("saved").as(
      db
        .insert(emails)
        .select(
          db
            .select(
              row(
                sql<string>`coalesce((select ${claimed.email} from ${claimed}), ${n.recipient}::text)`,
                sql<string | null>`(select ${claimed.name} from ${claimed})`,
              ),
            )
            .from(sql`(select 1) as one`)
            .where(or(wasClaimed, notInList)),
        )
        .returning({ id: emails.id }),
    );

    const rows = await db.with(claimed, saved).select({ id: saved.id }).from(saved);
    return rows.length > 0;
  }

  async leadLock(orgId: string, by: { leadId: string | null; recipient: string }): Promise<LeadLock | null> {
    const [lead] = await this.db
      .select({ heldBy: leads.heldBy, heldAt: leads.heldAt, contactedAt: leads.contactedAt, emailId: leads.emailId, heldByName: users.name })
      .from(leads)
      .leftJoin(users, eq(users.id, leads.heldBy))
      .where(and(eq(leads.orgId, orgId), by.leadId ? eq(leads.id, by.leadId) : sql`lower(${leads.email}) = ${by.recipient}`))
      .limit(1);
    return lead ?? null;
  }

  /**
   * ONE statement:
   *  saved  - the new email, copied from the parent (same organization, same person, step + 1, same chain)
   *  done   - the parent's reminder (if it has one) is marked done, only if the new email was saved
   */
  async createFollowUp(orgId: string, n: NewFollowUpInput): Promise<boolean> {
    const db = this.db;
    const now = new Date();
    const p = alias(emails, "p");
    const chainOf = sql`coalesce(${p.threadId}, ${p.id})`;
    const text = <T extends string | null>(v: T, name: string) => sql<T>`${v}::text`.as(name);

    const saved = db.$with("saved").as(
      db
        .insert(emails)
        .select(
          db
            .select({
              id: text(n.id, "id"),
              orgId: sql<string>`${p.orgId}`.as("orgId"),
              ownerId: text(n.ownerId, "ownerId"),
              token: text(n.token, "token"),
              recipientEmail: sql<string>`${p.recipientEmail}`.as("recipientEmail"),
              recipientName: sql<string | null>`${p.recipientName}`.as("recipientName"),
              label: text(n.label, "label"),
              status: sql<"draft">`'draft'::text`.as("status"),
              createdAt: sql<Date>`${now}::timestamptz`.as("createdAt"),
              sentAt: sql<Date | null>`NULL::timestamptz`.as("sentAt"),
              firstOpenAt: sql<Date | null>`NULL::timestamptz`.as("firstOpenAt"),
              lastOpenAt: sql<Date | null>`NULL::timestamptz`.as("lastOpenAt"),
              openCount: sql<number>`0`.as("openCount"),
              maybeCount: sql<number>`0`.as("maybeCount"),
              clickCount: sql<number>`0`.as("clickCount"),
              shareToken: sql<string | null>`NULL::text`.as("shareToken"),
              notes: text(n.notes, "notes"),
              threadId: sql<string>`${chainOf}`.as("threadId"),
              step: sql<number>`${p.step} + 1`.as("step"),
              followUpAt: sql<Date | null>`NULL::timestamptz`.as("followUpAt"),
              followUpIf: sql<FollowUpRule | null>`${n.followUpIf}::text`.as("followUpIf"),
              followUpDoneAt: sql<Date | null>`NULL::timestamptz`.as("followUpDoneAt"),
            })
            .from(p)
            .where(
              and(
                eq(p.orgId, orgId),
                eq(p.id, n.parentId),
                eq(p.ownerId, n.ownerId),
                isNotNull(p.sentAt),
                sql`lower(${p.recipientEmail}) = ${n.recipient}`,
                // No second follow-up for the same step.
                notExists(
                  db
                    .select({ one: sql`1` })
                    .from(emails)
                    .where(and(sql`${emails.threadId} = ${chainOf}`, sql`${emails.step} = ${p.step} + 1`)),
                ),
              ),
            ),
        )
        .returning({ id: emails.id }),
    );
    const done = db.$with("done").as(
      db
        .update(emails)
        .set({ followUpDoneAt: sql`coalesce(${emails.followUpDoneAt}, ${now}::timestamptz)` })
        .where(and(eq(emails.orgId, orgId), eq(emails.id, n.parentId), isNotNull(emails.followUpAt), exists(db.select({ one: sql`1` }).from(saved))))
        .returning({ id: emails.id }),
    );

    const rows = await db.with(saved, done).select({ id: saved.id }).from(saved);
    return rows.length > 0;
  }

  async findOwnParent(orgId: string, ownerId: string, parentId: string) {
    const [row] = await this.db
      .select({ sentAt: emails.sentAt, recipient: emails.recipientEmail })
      .from(emails)
      .where(ownedBy(orgId, parentId, ownerId))
      .limit(1);
    return row ?? null;
  }

  async lastSentTo(orgId: string, ownerId: string, address: string): Promise<LastSentRecord | null> {
    const next = alias(emails, "next");
    const [row] = await this.db
      .select({ id: emails.id, step: emails.step, name: emails.recipientName, address: emails.recipientEmail, subject: emails.label })
      .from(emails)
      .where(
        and(
          eq(emails.orgId, orgId),
          eq(emails.ownerId, ownerId),
          isNotNull(emails.sentAt),
          sql`lower(${emails.recipientEmail}) = ${address}`,
          notExists(
            this.db
              .select({ one: sql`1` })
              .from(next)
              .where(and(sql`${next.threadId} = coalesce(${emails.threadId}, ${emails.id})`, sql`${next.step} = ${emails.step} + 1`)),
          ),
        ),
      )
      .orderBy(desc(emails.sentAt))
      .limit(1);
    if (!row) return null;
    return { id: row.id, step: row.step, name: row.name?.trim().split(/\s+/)[0] || row.address, subject: row.subject };
  }
}
