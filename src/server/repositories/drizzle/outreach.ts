import { and, asc, desc, eq, inArray, isNotNull, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { companies, companyServiceLinks, companyServices, emails, leads, outreachDrafts } from "@/db/schema";
import { leadState } from "@/lib/leads";
import { newId } from "@/lib/ids";
import type { DraftFact } from "@/lib/outreach/metrics";
import type { CompanyServiceFact, OutreachHistory } from "@/lib/outreach/mapping";
import { rowsOf } from "./email-parts/shared";
import type { DraftRow, OutreachLeadRow, OutreachRepository, ServiceRecord } from "../contracts/outreach";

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
    const out = new Map<string, OutreachHistory>(list.map((l) => [l.id, { sent: [], drafts: [] }]));
    if (!list.length) return out;
    const byEmail = new Map<string, string[]>();
    for (const l of list) byEmail.set(l.email.toLowerCase(), [...(byEmail.get(l.email.toLowerCase()) ?? []), l.id]);
    const addresses = [...byEmail.keys()];
    const [sent, drafts] = await Promise.all([
      this.db
        .select({ to: sql<string>`lower(${emails.recipientEmail})`, sentAt: emails.sentAt, step: emails.step, subject: emails.label })
        .from(emails)
        .where(and(eq(emails.orgId, orgId), isNotNull(emails.sentAt), inArray(sql`lower(${emails.recipientEmail})`, addresses)))
        .orderBy(asc(emails.sentAt)),
      this.db
        .select({ leadId: outreachDrafts.leadId, step: outreachDrafts.step, problem: outreachDrafts.problem, subject: outreachDrafts.subject, templateKey: outreachDrafts.templateKey })
        .from(outreachDrafts)
        .where(and(eq(outreachDrafts.orgId, orgId), inArray(outreachDrafts.leadId, list.map((l) => l.id))))
        .orderBy(desc(outreachDrafts.createdAt)),
    ]);
    for (const e of sent) for (const id of byEmail.get(e.to) ?? []) out.get(id)!.sent.push({ sentAt: e.sentAt!, step: e.step, subject: e.subject });
    for (const { leadId, ...d } of drafts) out.get(leadId)?.drafts.push(d);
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

  async history(orgId: string, leadId: string, leadEmail: string): Promise<OutreachHistory> {
    const [sent, drafts] = await Promise.all([
      this.db
        .select({ sentAt: emails.sentAt, step: emails.step, subject: emails.label })
        .from(emails)
        .where(and(eq(emails.orgId, orgId), isNotNull(emails.sentAt), sql`lower(${emails.recipientEmail}) = lower(${leadEmail})`))
        .orderBy(asc(emails.sentAt)),
      this.db
        .select({ step: outreachDrafts.step, problem: outreachDrafts.problem, subject: outreachDrafts.subject, templateKey: outreachDrafts.templateKey })
        .from(outreachDrafts)
        .where(and(eq(outreachDrafts.orgId, orgId), eq(outreachDrafts.leadId, leadId)))
        .orderBy(desc(outreachDrafts.createdAt))
        .limit(50),
    ]);
    return { sent: sent.map((s) => ({ sentAt: s.sentAt!, step: s.step, subject: s.subject })), drafts };
  }

  async saveDraft(row: DraftRow): Promise<string> {
    const id = newId();
    await this.db.insert(outreachDrafts).values({ id, ...row });
    return id;
  }

  async draftFacts(orgId: string, since: Date | null): Promise<DraftFact[]> {
    // A draft counts as sent when an email with its step went to the lead after it was made; as replied
    // when the lead has a stage, or a reply was logged on an email to them.
    const rows = rowsOf<{
      lead_id: string; step: number; problem: string | null; voice: string; reader: string; region: string | null; template_key: string;
      ready: boolean; passed: number; total: number; checks: unknown; sent: boolean; replied: boolean;
    }>(
      await this.db.execute(sql`
        select d.lead_id, d.step, d.problem, d.voice, d.reader, d.region, d.template_key, d.ready, d.passed, d.total, d.checks,
          exists (
            select 1 from emails e
            where e.org_id = d.org_id and lower(e.recipient_email) = lower(l.email) and e.sent_at is not null
              and e.sent_at >= d.created_at and e.step = d.step
          ) as sent,
          (l.stage is not null or exists (
            select 1 from emails e where e.org_id = d.org_id and lower(e.recipient_email) = lower(l.email) and e.replied_at is not null
          )) as replied
        from outreach_drafts d
        join leads l on l.id = d.lead_id and l.org_id = d.org_id
        where d.org_id = ${orgId} ${since ? sql`and d.created_at >= ${since.toISOString()}::timestamptz` : sql``}
        order by d.created_at`),
    );
    return rows.map((r) => {
      const checks = (typeof r.checks === "string" ? JSON.parse(r.checks) : r.checks) as { id: string; pass: boolean }[];
      return {
        leadId: r.lead_id, step: Number(r.step), problem: r.problem, voice: r.voice, reader: r.reader, region: r.region, templateKey: r.template_key,
        ready: Boolean(r.ready), passed: Number(r.passed), total: Number(r.total), failed: (checks ?? []).filter((c) => !c.pass).map((c) => c.id),
        sent: Boolean(r.sent), replied: Boolean(r.sent) && Boolean(r.replied),
      };
    });
  }
}
