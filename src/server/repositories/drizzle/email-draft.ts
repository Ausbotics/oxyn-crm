import { and, asc, desc, eq, exists, isNotNull, isNull, lte, notExists, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "@/db";
import { companies, emails, leads, users } from "@/db/schema";
import { newId, randomToken } from "@/lib/ids";
import type { DraftInput, EmailDraftRecord, EmailDraftStatus } from "@/lib/email-drafts";
import { hashToken } from "@/server/crypto/link-token";
import type { ChainEnd, EmailDraftRepository, NewEmailDraft } from "../contracts/email-draft";

const author = alias(users, "draft_author");
const child = alias(emails, "child");

/** An email belongs to the lead with its recipient's address. */
const leadOf = and(eq(leads.orgId, emails.orgId), sql`lower(${leads.email}) = lower(${emails.recipientEmail})`);

const cols = {
  id: emails.id,
  leadId: leads.id,
  leadEmail: leads.email,
  leadName: leads.name,
  companyId: leads.companyId,
  companyName: sql<string | null>`coalesce(${companies.name}, ${leads.company})`,
  type: emails.type,
  step: emails.step,
  followsOn: emails.previousEmailId,
  templateId: emails.templateId,
  templateName: emails.templateName,
  subject: emails.subject,
  label: emails.label,
  body: emails.body,
  status: emails.status,
  createdBy: emails.ownerId,
  authorName: author.name,
  authorEmail: author.email,
  sentAt: emails.sentAt,
  scheduledTime: emails.scheduledTime,
  createdAt: emails.createdAt,
};

/** Emails written in the app, kept in `emails` like every other email. */
export class DrizzleEmailDraftRepository implements EmailDraftRepository {
  constructor(private readonly db: Db) {}

  private select() {
    return this.db
      .select(cols)
      .from(emails)
      .innerJoin(leads, leadOf)
      .leftJoin(companies, and(eq(companies.id, leads.companyId), eq(companies.orgId, leads.orgId)))
      .leftJoin(author, eq(author.id, emails.ownerId));
  }

  async create(orgId: string, input: NewEmailDraft): Promise<string | null> {
    const [lead] = await this.db
      .select({ email: leads.email, name: leads.name })
      .from(leads)
      .where(and(eq(leads.orgId, orgId), eq(leads.id, input.leadId)))
      .limit(1);
    if (!lead) return null;
    const id = newId();
    await this.db.insert(emails).values({
      id,
      orgId,
      ownerId: input.createdBy,
      // Only the hash is stored: the token is never shown or needed again.
      token: hashToken(randomToken(22)),
      recipientEmail: lead.email,
      recipientName: lead.name,
      label: input.subject || null,
      type: input.followsOn ? input.followsOn.type : "initiate",
      // A follow-up joins the thread of the email it follows up on; an initiate starts its own.
      threadId: input.followsOn ? sql<string>`(select p.thread_id from ${emails} p where p.org_id = ${orgId} and p.id = ${input.followsOn.id})` : id,
      previousEmailId: input.followsOn?.id ?? null,
      step: input.followsOn ? input.followsOn.step + 1 : 1,
      templateId: input.templateId,
      templateName: input.templateName,
      subject: input.subject,
      body: input.body,
      followUpIf: input.followUpIf,
    });
    return id;
  }

  async find(orgId: string, id: string): Promise<EmailDraftRecord | null> {
    const [row] = await this.select().where(and(eq(emails.orgId, orgId), eq(emails.id, id))).limit(1);
    return (row as EmailDraftRecord | undefined) ?? null;
  }

  async list(orgId: string, filter: { leadId?: string | null; status?: EmailDraftStatus | null; dueBy?: Date | null; limit: number }): Promise<EmailDraftRecord[]> {
    const where = [eq(emails.orgId, orgId)];
    if (filter.leadId) where.push(eq(leads.id, filter.leadId));
    if (filter.status) where.push(eq(emails.status, filter.status));
    // Scheduled drafts whose time has come, soonest first.
    if (filter.dueBy) where.push(isNull(emails.sentAt), isNotNull(emails.scheduledTime), lte(emails.scheduledTime, filter.dueBy));
    const order = filter.dueBy ? [asc(emails.scheduledTime), asc(emails.id)] : [desc(emails.createdAt), desc(emails.id)];
    const rows = await this.select().where(and(...where)).orderBy(...order).limit(filter.limit);
    return rows as EmailDraftRecord[];
  }

  async countOpen(orgId: string, leadId: string): Promise<number> {
    const [row] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(emails)
      .innerJoin(leads, leadOf)
      .where(and(eq(emails.orgId, orgId), eq(leads.id, leadId), eq(emails.status, "draft")));
    return Number(row?.n ?? 0);
  }

  async chainEnd(orgId: string, leadId: string): Promise<ChainEnd | null> {
    const [row] = await this.db
      .select({
        id: emails.id,
        step: emails.step,
        type: emails.type,
        hasNext: exists(this.db.select({ one: sql`1` }).from(child).where(and(eq(child.orgId, orgId), eq(child.previousEmailId, emails.id)))),
      })
      .from(emails)
      .innerJoin(leads, leadOf)
      .where(
        and(
          eq(emails.orgId, orgId),
          eq(leads.id, leadId),
          isNotNull(emails.sentAt),
        ),
      )
      .orderBy(desc(emails.sentAt), desc(emails.id))
      .limit(1);
    return row ? { ...row, hasNext: Boolean(row.hasNext) } : null;
  }

  async update(orgId: string, id: string, input: DraftInput): Promise<boolean> {
    const rows = await this.db
      .update(emails)
      .set({ ...input, label: input.subject || null })
      .where(and(eq(emails.orgId, orgId), eq(emails.id, id), eq(emails.status, "draft")))
      .returning({ id: emails.id });
    return rows.length > 0;
  }

  async delete(orgId: string, id: string): Promise<boolean> {
    const rows = await this.db
      .delete(emails)
      .where(
        and(
          eq(emails.orgId, orgId),
          eq(emails.id, id),
          eq(emails.status, "draft"),
          notExists(this.db.select({ one: sql`1` }).from(child).where(and(eq(child.orgId, orgId), eq(child.previousEmailId, id)))),
        ),
      )
      .returning({ id: emails.id });
    return rows.length > 0;
  }
}
