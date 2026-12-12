import { and, asc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { emailTemplates } from "@/db/schema";
import { newId } from "@/lib/ids";
import type { TemplateInput, TemplateRecord } from "@/lib/templates";
import type { TemplateRepository } from "../contracts/template";

const cols = {
  id: emailTemplates.id,
  name: emailTemplates.name,
  type: emailTemplates.type,
  subject: emailTemplates.subject,
  body: emailTemplates.body,
  createdBy: emailTemplates.createdBy,
  createdAt: emailTemplates.createdAt,
  updatedAt: emailTemplates.updatedAt,
};

export class DrizzleTemplateRepository implements TemplateRepository {
  constructor(private readonly db: Db) {}

  list(orgId: string, limit: number): Promise<TemplateRecord[]> {
    return this.db.select(cols).from(emailTemplates).where(eq(emailTemplates.orgId, orgId)).orderBy(asc(sql`lower(${emailTemplates.name})`), asc(emailTemplates.id)).limit(limit);
  }

  async find(orgId: string, id: string): Promise<TemplateRecord | null> {
    const [row] = await this.db.select(cols).from(emailTemplates).where(and(eq(emailTemplates.orgId, orgId), eq(emailTemplates.id, id))).limit(1);
    return row ?? null;
  }

  async count(orgId: string): Promise<number> {
    const [row] = await this.db.select({ n: sql<number>`count(*)::int` }).from(emailTemplates).where(eq(emailTemplates.orgId, orgId));
    return Number(row?.n ?? 0);
  }

  async create(orgId: string, createdBy: string, input: TemplateInput): Promise<TemplateRecord> {
    const [row] = await this.db.insert(emailTemplates).values({ id: newId(), orgId, createdBy, ...input }).returning(cols);
    return row;
  }

  async update(orgId: string, id: string, input: TemplateInput): Promise<boolean> {
    const rows = await this.db
      .update(emailTemplates)
      .set({ ...input, updatedAt: new Date() })
      .where(and(eq(emailTemplates.orgId, orgId), eq(emailTemplates.id, id)))
      .returning({ id: emailTemplates.id });
    return rows.length > 0;
  }

  async delete(orgId: string, id: string): Promise<boolean> {
    const rows = await this.db.delete(emailTemplates).where(and(eq(emailTemplates.orgId, orgId), eq(emailTemplates.id, id))).returning({ id: emailTemplates.id });
    return rows.length > 0;
  }
}
