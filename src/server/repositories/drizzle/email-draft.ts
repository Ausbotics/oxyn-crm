import { and, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "@/db";
import { companies, emailDrafts, leads, users } from "@/db/schema";
import { newId } from "@/lib/ids";
import type { DraftInput, EmailDraftRecord, EmailDraftStatus } from "@/lib/email-drafts";
import type { EmailDraftRepository, NewEmailDraft } from "../contracts/email-draft";

const author = alias(users, "draft_author");

const cols = {
  id: emailDrafts.id,
  leadId: emailDrafts.leadId,
  leadEmail: leads.email,
  leadName: leads.name,
  companyId: leads.companyId,
  companyName: sql<string | null>`coalesce(${companies.name}, ${leads.company})`,
  templateId: emailDrafts.templateId,
  templateName: emailDrafts.templateName,
  subject: emailDrafts.subject,
  body: emailDrafts.body,
  status: emailDrafts.status,
  createdBy: emailDrafts.createdBy,
  authorName: author.name,
  authorEmail: author.email,
  sentBy: emailDrafts.sentBy,
  sentAt: emailDrafts.sentAt,
  createdAt: emailDrafts.createdAt,
  updatedAt: emailDrafts.updatedAt,
};

export class DrizzleEmailDraftRepository implements EmailDraftRepository {
  constructor(private readonly db: Db) {}

  private select() {
    return this.db
      .select(cols)
      .from(emailDrafts)
      .innerJoin(leads, and(eq(leads.id, emailDrafts.leadId), eq(leads.orgId, emailDrafts.orgId)))
      .leftJoin(companies, and(eq(companies.id, leads.companyId), eq(companies.orgId, leads.orgId)))
      .leftJoin(author, eq(author.id, emailDrafts.createdBy));
  }

  async create(orgId: string, input: NewEmailDraft): Promise<string> {
    const id = newId();
    await this.db.insert(emailDrafts).values({ id, orgId, ...input });
    return id;
  }

  async find(orgId: string, id: string): Promise<EmailDraftRecord | null> {
    const [row] = await this.select().where(and(eq(emailDrafts.orgId, orgId), eq(emailDrafts.id, id))).limit(1);
    return (row as EmailDraftRecord | undefined) ?? null;
  }

  async list(orgId: string, filter: { leadId?: string | null; status?: EmailDraftStatus | null; limit: number }): Promise<EmailDraftRecord[]> {
    const where = [eq(emailDrafts.orgId, orgId)];
    if (filter.leadId) where.push(eq(emailDrafts.leadId, filter.leadId));
    if (filter.status) where.push(eq(emailDrafts.status, filter.status));
    const rows = await this.select().where(and(...where)).orderBy(desc(emailDrafts.createdAt), desc(emailDrafts.id)).limit(filter.limit);
    return rows as EmailDraftRecord[];
  }

  async countOpen(orgId: string, leadId: string): Promise<number> {
    const [row] = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(emailDrafts)
      .where(and(eq(emailDrafts.orgId, orgId), eq(emailDrafts.leadId, leadId), eq(emailDrafts.status, "draft")));
    return Number(row?.n ?? 0);
  }

  async update(orgId: string, id: string, input: DraftInput): Promise<boolean> {
    const rows = await this.db
      .update(emailDrafts)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(emailDrafts.orgId, orgId), eq(emailDrafts.id, id), eq(emailDrafts.status, "draft")))
      .returning({ id: emailDrafts.id });
    return rows.length > 0;
  }

  async delete(orgId: string, id: string): Promise<boolean> {
    const rows = await this.db
      .delete(emailDrafts)
      .where(and(eq(emailDrafts.orgId, orgId), eq(emailDrafts.id, id), eq(emailDrafts.status, "draft")))
      .returning({ id: emailDrafts.id });
    return rows.length > 0;
  }

  async markSent(orgId: string, id: string, userId: string): Promise<boolean> {
    const now = new Date();
    const rows = await this.db
      .update(emailDrafts)
      .set({ status: "sent", sentBy: userId, sentAt: now, updatedAt: now })
      .where(and(eq(emailDrafts.orgId, orgId), eq(emailDrafts.id, id), eq(emailDrafts.status, "draft")))
      .returning({ id: emailDrafts.id });
    return rows.length > 0;
  }
}
