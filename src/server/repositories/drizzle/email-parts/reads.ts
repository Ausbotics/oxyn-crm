import { openToken } from "@/server/crypto/link-token";
import { and, asc, desc, eq, gte, ilike, inArray, or, sql } from "drizzle-orm";
import { type Db } from "@/db";
import { emailStatus, emails, leads, users } from "@/db/schema";
import type { ChainStepRecord, EmailDetailRecord, EmailListQuery, EmailListRow, EmailReads, EmailTotalsRecord } from "../../contracts/email";
import { chainIdsOf, forLeadSql, storedStatuses } from "./shared";

export class DrizzleEmailReads implements EmailReads {
  constructor(private readonly db: Db) {}

  async detail(orgId: string, id: string): Promise<EmailDetailRecord | null> {
    const db = this.db;

    const chain = db
      .select({
        id: emails.id,
        step: emails.step,
        type: emails.type,
        previousEmailId: emails.previousEmailId,
        label: emails.label,
        subject: emails.subject,
        status: emails.status,
        sentAt: emails.sentAt,
        forLead: forLeadSql,
      })
      .from(emails)
      .where(and(eq(emails.orgId, orgId), sql`${emails.id} in ${chainIdsOf(orgId, id)}`))
      .orderBy(asc(emails.step), asc(emails.createdAt))
      .limit(50);

    const [[email], chainRows, [lead]] = await Promise.all([
      db
        .select({
          id: emails.id,
          orgId: emails.orgId,
          ownerId: emails.ownerId,
          ownerName: users.name,
          token: emails.token,
          recipientEmail: emails.recipientEmail,
          recipientName: emails.recipientName,
          label: emails.label,
          status: emails.status,
          sentAt: emails.sentAt,
          forLead: forLeadSql,
          shareToken: emails.shareToken,
          notes: emails.notes,
          step: emails.step,
          type: emails.type,
          previousEmailId: emails.previousEmailId,
          subject: emails.subject,
          body: emails.body,
          templateName: emails.templateName,
          followUpAt: emails.followUpAt,
          followUpIf: emails.followUpIf,
          followUpDoneAt: emails.followUpDoneAt,
          repliedAt: emails.repliedAt,
          scheduledTime: emails.scheduledTime,
          createdAt: emails.createdAt,
        })
        .from(emails)
        .innerJoin(users, eq(users.id, emails.ownerId))
        .where(and(eq(emails.id, id), eq(emails.orgId, orgId)))
        .limit(1),
      chain,
      db
        .select({ name: leads.name, company: leads.company, email: leads.email, heldAt: leads.heldAt, contactedAt: leads.contactedAt })
        .from(leads)
        .where(and(eq(leads.orgId, orgId), eq(leads.emailId, id)))
        .limit(1),
    ]);
    if (!email) return null;
    return {
      email: { ...email, shareToken: openToken(email.shareToken), status: emailStatus(email.status), forLead: Boolean(email.forLead) },
      chain: chainRows.map((c): ChainStepRecord => ({ ...c, status: emailStatus(c.status), forLead: Boolean(c.forLead) })),
      lead: lead ?? null,
    };
  }

  async totals(orgId: string, ownerId: string): Promise<EmailTotalsRecord> {
    const [r] = await this.db
      .select({
        drafts: sql<number>`(count(*) filter (where ${emails.sentAt} is null))::int`,
        sent: sql<number>`(count(*) filter (where ${emails.sentAt} is not null))::int`,
        leadEmails: sql<number>`(count(*) filter (where ${emails.sentAt} is not null and ${forLeadSql}))::int`,
      })
      .from(emails)
      .where(and(eq(emails.orgId, orgId), eq(emails.ownerId, ownerId)));
    return { drafts: Number(r?.drafts ?? 0), sent: Number(r?.sent ?? 0), leadEmails: Number(r?.leadEmails ?? 0) };
  }

  async sentSince(orgId: string, ownerId: string, since: Date) {
    const rows = await this.db
      .select({ sentAt: emails.sentAt, forLead: forLeadSql })
      .from(emails)
      .where(and(eq(emails.orgId, orgId), eq(emails.ownerId, ownerId), gte(emails.sentAt, since)));
    return rows.map((r) => ({ sentAt: r.sentAt!, forLead: Boolean(r.forLead) }));
  }

  async list(orgId: string, ownerId: string, q: EmailListQuery): Promise<EmailListRow[]> {
    const search = q.search?.trim() ?? "";
    const like = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
    const rows = await this.db
      .select({
        id: emails.id,
        recipientEmail: emails.recipientEmail,
        recipientName: emails.recipientName,
        label: emails.label,
        status: emails.status,
        sentAt: emails.sentAt,
        forLead: forLeadSql,
        step: emails.step,
        type: emails.type,
        subject: emails.subject,
      })
      .from(emails)
      .where(
        and(
          eq(emails.orgId, orgId),
          eq(emails.ownerId, ownerId),
          q.statuses?.length ? inArray(emails.status, storedStatuses(q.statuses)) : undefined,
          search ? or(ilike(emails.recipientEmail, like), ilike(emails.recipientName, like), ilike(emails.label, like), ilike(emails.subject, like), ilike(emails.notes, like)) : undefined,
        ),
      )
      .orderBy(desc(sql`coalesce(${emails.sentAt}, ${emails.createdAt})`))
      .limit(q.limit);
    return rows.map((r) => ({ ...r, status: emailStatus(r.status), forLead: Boolean(r.forLead) }));
  }
}
