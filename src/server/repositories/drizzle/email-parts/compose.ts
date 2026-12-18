import {
  and,
  eq,
  exists,
  isNotNull,
  isNull,
  lte,
  ne,
  notExists,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { type Db } from "@/db";
import { emails, leads, users } from "@/db/schema";
import { LEAD_HOLD_MS } from "@/lib/leads";
import type {
  FollowUpRule,
  FollowableRecord,
  LeadLock,
  NewEmailInput,
  NewFollowUpInput,
  EmailComposer,
} from "../../contracts/email";
import { ownedBy } from "./shared";

export class DrizzleEmailCompose implements EmailComposer {
  constructor(private readonly db: Db) {}

  async create(orgId: string, n: NewEmailInput): Promise<boolean> {
    const db = this.db;
    const cutoff = new Date(Date.now() - LEAD_HOLD_MS);
    const now = new Date();
    const sameAddress = and(
      eq(leads.orgId, orgId),
      sql`lower(${leads.email}) = ${n.recipient}`,
    )!;
    const thisLead = n.leadId
      ? and(eq(leads.orgId, orgId), eq(leads.id, n.leadId))!
      : sameAddress;

    const claimed = db.$with("claimed").as(
      db
        .update(leads)
        .set({
          heldBy: n.ownerId,
          heldAt: now,
          emailId: n.id,
          contactedAt: null,
        })
        .where(
          and(
            thisLead,
            isNull(leads.contactedAt),
            or(
              isNull(leads.heldBy),
              lte(leads.heldAt, cutoff),
              and(eq(leads.heldBy, n.ownerId), isNull(leads.emailId)),
            ),
          ),
        )
        .returning({ email: leads.email, name: leads.name }),
    );

    const row = (
      recipientEmail: SQL<string>,
      recipientName: SQL<string | null>,
    ) => ({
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
      shareToken: sql<string | null>`NULL::text`.as("shareToken"),
      shareTokenHash: sql<string | null>`NULL::text`.as("shareTokenHash"),
      notes: sql<string | null>`${n.notes}::text`.as("notes"),
      // An initiate starts its own thread.
      threadId: sql<string>`${n.id}::text`.as("threadId"),
      previousEmailId: sql<string | null>`NULL::text`.as("previousEmailId"),
      step: sql<number>`1`.as("step"),
      type: sql<"initiate">`'initiate'::text`.as("type"),
      templateId: sql<string | null>`NULL::text`.as("templateId"),
      templateName: sql<string | null>`NULL::text`.as("templateName"),
      subject: sql<string>`${n.subject}::text`.as("subject"),
      body: sql<string>`${n.body}::text`.as("body"),
      followUpAt: sql<Date | null>`NULL::timestamptz`.as("followUpAt"),
      followUpIf: sql<FollowUpRule | null>`${n.followUpIf}::text`.as(
        "followUpIf",
      ),
      followUpDoneAt: sql<Date | null>`NULL::timestamptz`.as("followUpDoneAt"),
      repliedAt: sql<Date | null>`NULL::timestamptz`.as("repliedAt"),
      // Every column of emails, in table order: insert … select fails if one is missing (see src/db/schema.ts).
      scheduledTime: sql<Date | null>`NULL::timestamptz`.as("scheduledTime"),
    });

    const wasClaimed = exists(db.select({ one: sql`1` }).from(claimed));
    const notInList = n.leadId
      ? sql`false`
      : notExists(
          db
            .select({ one: sql`1` })
            .from(leads)
            .where(sameAddress),
        );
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

    const rows = await db
      .with(claimed, saved)
      .select({ id: saved.id })
      .from(saved);
    return rows.length > 0;
  }

  async leadLock(
    orgId: string,
    by: { leadId: string | null; recipient: string },
  ): Promise<LeadLock | null> {
    const [lead] = await this.db
      .select({
        heldBy: leads.heldBy,
        heldAt: leads.heldAt,
        contactedAt: leads.contactedAt,
        emailId: leads.emailId,
        heldByName: users.name,
      })
      .from(leads)
      .leftJoin(users, eq(users.id, leads.heldBy))
      .where(
        and(
          eq(leads.orgId, orgId),
          by.leadId
            ? eq(leads.id, by.leadId)
            : sql`lower(${leads.email}) = ${by.recipient}`,
        ),
      )
      .limit(1);
    return lead ?? null;
  }

  async createFollowUp(orgId: string, n: NewFollowUpInput): Promise<boolean> {
    const db = this.db;
    const now = new Date();
    const p = alias(emails, "p");
    const text = <T extends string | null>(v: T, name: string) =>
      sql<T>`${v}::text`.as(name);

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
              recipientEmail: sql<string>`${p.recipientEmail}`.as(
                "recipientEmail",
              ),
              recipientName: sql<string | null>`${p.recipientName}`.as(
                "recipientName",
              ),
              label: text(n.label, "label"),
              status: sql<"draft">`'draft'::text`.as("status"),
              createdAt: sql<Date>`${now}::timestamptz`.as("createdAt"),
              sentAt: sql<Date | null>`NULL::timestamptz`.as("sentAt"),
              shareToken: sql<string | null>`NULL::text`.as("shareToken"),
              shareTokenHash: sql<string | null>`NULL::text`.as(
                "shareTokenHash",
              ),
              notes: text(n.notes, "notes"),
              threadId: sql<string>`${p.threadId}`.as("threadId"),
              previousEmailId: sql<string>`${p.id}`.as("previousEmailId"),
              step: sql<number>`${p.step} + 1`.as("step"),
              type: text(n.type ?? "follow-up", "type"),
              templateId: sql<string | null>`NULL::text`.as("templateId"),
              templateName: sql<string | null>`NULL::text`.as("templateName"),
              subject: text(n.subject, "subject"),
              body: text(n.body, "body"),
              followUpAt: sql<Date | null>`NULL::timestamptz`.as("followUpAt"),
              followUpIf: sql<FollowUpRule | null>`${n.followUpIf}::text`.as(
                "followUpIf",
              ),
              followUpDoneAt: sql<Date | null>`NULL::timestamptz`.as(
                "followUpDoneAt",
              ),
              repliedAt: sql<Date | null>`NULL::timestamptz`.as("repliedAt"),
              scheduledTime: sql<Date | null>`NULL::timestamptz`.as("scheduledTime"),
            })
            .from(p)
            .where(
              and(
                eq(p.orgId, orgId),
                eq(p.id, n.parentId),
                eq(p.ownerId, n.ownerId),
                isNotNull(p.sentAt),
                ne(p.type, "close"),
                sql`lower(${p.recipientEmail}) = ${n.recipient}`,
                notExists(
                  db
                    .select({ one: sql`1` })
                    .from(emails)
                    .where(eq(emails.previousEmailId, p.id)),
                ),
              ),
            ),
        )
        .returning({ id: emails.id }),
    );
    // The email followed up is never changed: this one points at it (previousEmailId).
    const rows = await db
      .with(saved)
      .select({ id: saved.id })
      .from(saved);
    return rows.length > 0;
  }

  async findOwnParent(orgId: string, ownerId: string, parentId: string) {
    const [row] = await this.db
      .select({ sentAt: emails.sentAt, recipient: emails.recipientEmail, type: emails.type })
      .from(emails)
      .where(ownedBy(orgId, parentId, ownerId))
      .limit(1);
    return row ?? null;
  }

  async followableTo(
    orgId: string,
    ownerId: string,
    address: string,
  ): Promise<FollowableRecord[]> {
    // Every email you wrote to this address, so each initiate can be followed to the end of its chain.
    const rows = await this.db
      .select({
        id: emails.id,
        previousEmailId: emails.previousEmailId,
        step: emails.step,
        type: emails.type,
        name: emails.recipientName,
        address: emails.recipientEmail,
        subject: sql<string | null>`coalesce(nullif(${emails.subject}, ''), ${emails.label})`,
        sentAt: emails.sentAt,
      })
      .from(emails)
      .where(
        and(
          eq(emails.orgId, orgId),
          eq(emails.ownerId, ownerId),
          sql`lower(${emails.recipientEmail}) = ${address}`,
        ),
      );
    const childOf = new Map(rows.filter((r) => r.previousEmailId).map((r) => [r.previousEmailId!, r]));
    const out: FollowableRecord[] = [];
    for (const root of rows) {
      if (root.type !== "initiate" || !root.sentAt) continue;
      let tail = root;
      const seen = new Set([root.id]);
      for (let next = childOf.get(tail.id); next && !seen.has(next.id); next = childOf.get(tail.id)) {
        seen.add(next.id);
        tail = next;
      }
      if (tail.type === "close") continue;
      out.push({
        id: root.id,
        name: root.name?.trim().split(/\s+/)[0] || root.address,
        subject: root.subject,
        sentAt: root.sentAt,
        tailId: tail.id,
        tailStep: tail.step,
      });
    }
    return out.sort((a, b) => b.sentAt.getTime() - a.sentAt.getTime()).slice(0, 50);
  }
}
