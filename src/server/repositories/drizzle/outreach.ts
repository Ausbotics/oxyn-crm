import { and, asc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { companies, companyServiceLinks, companyServices, emails, leads } from "@/db/schema";
import { leadState } from "@/lib/leads";
import type { CompanyServiceFact, OutreachHistory } from "@/lib/outreach/mapping";
import type { OutreachLeadRow, OutreachRepository, ServiceRecord } from "../contracts/outreach";

export class DrizzleOutreachRepository implements OutreachRepository {
  constructor(private readonly db: Db) {}

  async leadsPage(orgId: string, offset: number, limit: number): Promise<OutreachLeadRow[]> {
    return this.leadRows(orgId, { offset, limit });
  }

  async leadsByIds(orgId: string, ids: string[]): Promise<OutreachLeadRow[]> {
    const unique = [...new Set(ids)];
    return unique.length ? this.leadRows(orgId, { ids: unique, offset: 0, limit: unique.length }) : [];
  }

  private async leadRows(orgId: string, opts: { ids?: string[]; offset: number; limit: number }): Promise<OutreachLeadRow[]> {
    const rows = await this.db
      .select({
        id: leads.id, email: leads.email, name: leads.name, title: leads.title, country: leads.country, tags: leads.tags, stage: leads.stage,
        heldAt: leads.heldAt, heldBy: leads.heldBy, contactedAt: leads.contactedAt, companyText: leads.company, city: leads.city, phone: leads.phone,
        website: leads.website, linkedin: leads.linkedin, createdAt: leads.createdAt, verifiedAt: leads.verifiedAt,
        cId: companies.id, cName: companies.name, cSize: companies.size, cCountry: companies.country, cWebsite: companies.website, cDomain: companies.domain, cIndustry: companies.industry,
      })
      .from(leads)
      .leftJoin(companies, and(eq(companies.id, leads.companyId), eq(companies.orgId, leads.orgId)))
      .where(and(eq(leads.orgId, orgId), opts.ids ? inArray(leads.id, opts.ids) : undefined))
      .orderBy(asc(leads.createdAt), asc(leads.id))
      .limit(opts.limit)
      .offset(opts.offset);
    const now = Date.now();
    return rows.map((r) => ({
      lead: {
        id: r.id, email: r.email, name: r.name, title: r.title, country: r.country, tags: r.tags, stage: r.stage,
        state: leadState(r, now), heldBy: r.heldBy, verified: Boolean(r.verifiedAt), company: r.companyText, city: r.city, phone: r.phone, website: r.website, linkedin: r.linkedin, createdAt: r.createdAt,
      },
      company: r.cId ? { id: r.cId, name: r.cName!, size: r.cSize, country: r.cCountry, website: r.cWebsite, domain: r.cDomain, industry: r.cIndustry } : null,
    }));
  }

  async servicesFor(orgId: string, companyIds: string[]): Promise<Map<string, CompanyServiceFact[]>> {
    const out = new Map<string, CompanyServiceFact[]>();
    if (!companyIds.length) return out;
    const rows = await this.db
      .select({
        companyId: companyServiceLinks.companyId, serviceId: companyServices.id, name: companyServices.name, phrase: companyServices.phrase,
        problems: companyServices.problems, sourceUrl: companyServiceLinks.sourceUrl, evidence: companyServiceLinks.evidence,
      })
      .from(companyServiceLinks)
      .innerJoin(companyServices, eq(companyServices.id, companyServiceLinks.serviceId))
      .where(and(eq(companyServiceLinks.orgId, orgId), inArray(companyServiceLinks.companyId, [...new Set(companyIds)])))
      .orderBy(asc(companyServices.position));
    for (const { companyId, ...s } of rows) out.set(companyId, [...(out.get(companyId) ?? []), s]);
    return out;
  }

  async historyFor(orgId: string, list: { id: string; email: string }[]): Promise<Map<string, OutreachHistory>> {
    const out = new Map<string, OutreachHistory>(list.map((l) => [l.id, { sent: [] }]));
    if (!list.length) return out;
    const byEmail = new Map<string, string[]>();
    for (const l of list) byEmail.set(l.email.toLowerCase(), [...(byEmail.get(l.email.toLowerCase()) ?? []), l.id]);
    const addresses = [...byEmail.keys()];
    const sent = await this.db
      .select({ to: sql<string>`lower(${emails.recipientEmail})`, sentAt: emails.sentAt, step: emails.step, subject: emails.label })
      .from(emails)
      .where(and(eq(emails.orgId, orgId), isNotNull(emails.sentAt), inArray(sql`lower(${emails.recipientEmail})`, addresses)))
      .orderBy(asc(emails.sentAt));
    for (const e of sent) for (const id of byEmail.get(e.to) ?? []) out.get(id)!.sent.push({ sentAt: e.sentAt!, step: e.step, subject: e.subject });
    return out;
  }

  services(): Promise<ServiceRecord[]> {
    return this.db
      .select({ id: companyServices.id, name: companyServices.name, category: companyServices.category, phrase: companyServices.phrase, description: companyServices.description, problems: companyServices.problems })
      .from(companyServices)
      .orderBy(asc(companyServices.position), asc(companyServices.id));
  }

  companyServices(orgId: string, companyId: string): Promise<CompanyServiceFact[]> {
    return this.db
      .select({
        serviceId: companyServices.id, name: companyServices.name, phrase: companyServices.phrase, problems: companyServices.problems,
        sourceUrl: companyServiceLinks.sourceUrl, evidence: companyServiceLinks.evidence,
      })
      .from(companyServiceLinks)
      .innerJoin(companyServices, eq(companyServices.id, companyServiceLinks.serviceId))
      .where(and(eq(companyServiceLinks.orgId, orgId), eq(companyServiceLinks.companyId, companyId)))
      .orderBy(asc(companyServices.position));
  }

  async linkService(orgId: string, companyId: string, serviceId: string, info: { sourceUrl: string | null; evidence: string | null }, userId: string): Promise<boolean> {
    const [company] = await this.db.select({ id: companies.id }).from(companies).where(and(eq(companies.orgId, orgId), eq(companies.id, companyId))).limit(1);
    const [service] = await this.db.select({ id: companyServices.id }).from(companyServices).where(eq(companyServices.id, serviceId)).limit(1);
    if (!company || !service) return false;
    await this.db
      .insert(companyServiceLinks)
      .values({ orgId, companyId, serviceId, sourceUrl: info.sourceUrl, evidence: info.evidence, createdBy: userId })
      .onConflictDoUpdate({ target: [companyServiceLinks.companyId, companyServiceLinks.serviceId], set: { sourceUrl: info.sourceUrl, evidence: info.evidence } });
    return true;
  }

  async unlinkService(orgId: string, companyId: string, serviceId: string): Promise<boolean> {
    const rows = await this.db
      .delete(companyServiceLinks)
      .where(and(eq(companyServiceLinks.orgId, orgId), eq(companyServiceLinks.companyId, companyId), eq(companyServiceLinks.serviceId, serviceId)))
      .returning({ id: companyServiceLinks.serviceId });
    return rows.length > 0;
  }

  async history(orgId: string, leadEmail: string): Promise<OutreachHistory> {
    const sent = await this.db
      .select({ sentAt: emails.sentAt, step: emails.step, subject: emails.label })
      .from(emails)
      .where(and(eq(emails.orgId, orgId), isNotNull(emails.sentAt), sql`lower(${emails.recipientEmail}) = lower(${leadEmail})`))
      .orderBy(asc(emails.sentAt));
    return { sent: sent.map((s) => ({ sentAt: s.sentAt!, step: s.step, subject: s.subject })) };
  }
}
