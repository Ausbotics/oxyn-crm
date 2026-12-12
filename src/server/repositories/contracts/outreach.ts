import type { DraftFact } from "@/lib/outreach/metrics";
import type { CompanyServiceFact, OutreachCompany, OutreachHistory, OutreachLead } from "@/lib/outreach/mapping";

export type ServiceRecord = { id: string; name: string; category: string; phrase: string; description: string; problems: string[] };

export type DraftRow = {
  orgId: string;
  leadId: string;
  companyId: string | null;
  templateKey: string;
  step: number;
  problem: string | null;
  reader: string;
  voice: string;
  region: string | null;
  spelling: string;
  subject: string | null;
  body: string;
  facts: unknown[];
  checks: unknown[];
  passed: number;
  total: number;
  ready: boolean;
  createdBy: string | null;
};

export type OutreachLeadRow = { lead: OutreachLead & { company: string | null; city: string | null; phone: string | null; website: string | null; linkedin: string | null; createdAt: Date }; company: OutreachCompany | null };

export interface OutreachRepository {
  /** One page of the organization's leads with their companies, oldest first, for the outreach batch. */
  leadsPage(orgId: string, offset: number, limit: number): Promise<OutreachLeadRow[]>;
  /** The same rows for the given leads only (any order); ids from another organization are left out. */
  leadsByIds(orgId: string, ids: string[]): Promise<OutreachLeadRow[]>;
  /** Services for many companies at once, by company id. */
  servicesFor(orgId: string, companyIds: string[]): Promise<Map<string, CompanyServiceFact[]>>;
  /** Sent emails and drafts for many leads at once, by lead id. */
  historyFor(orgId: string, leads: { id: string; email: string }[]): Promise<Map<string, OutreachHistory>>;
  /** The fixed service catalogue. */
  services(): Promise<ServiceRecord[]>;
  /** A company's services, with where each was seen. */
  companyServices(orgId: string, companyId: string): Promise<CompanyServiceFact[]>;
  /** Adds or updates one link. False when the company or service isn't there. */
  linkService(orgId: string, companyId: string, serviceId: string, info: { sourceUrl: string | null; evidence: string | null }, userId: string): Promise<boolean>;
  unlinkService(orgId: string, companyId: string, serviceId: string): Promise<boolean>;
  /** Emails sent to the lead and earlier drafts for them. */
  history(orgId: string, leadId: string, leadEmail: string): Promise<OutreachHistory>;
  saveDraft(row: DraftRow): Promise<string>;
  /** Drafts with whether each was sent and replied to, for the metrics. */
  draftFacts(orgId: string, since: Date | null): Promise<DraftFact[]>;
}
