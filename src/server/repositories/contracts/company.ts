import type { CompanyInput, CompanyListItem, CompanyRecord } from "@/lib/companies";

/** "name" or "domain": which unique field another company in the organization already uses. */
export type CompanyClash = "name" | "domain";

export interface CompanyRepository {
  /** country matches exactly (as stored); q matches name or domain. */
  list(orgId: string, opts: { q?: string; country?: string; limit: number; offset: number }): Promise<{ total: number; rows: CompanyListItem[] }>;
  /** Each country used by a company, with how many, most common first. */
  countries(orgId: string): Promise<{ value: string; n: number }[]>;
  find(orgId: string, id: string): Promise<CompanyRecord | null>;
  create(orgId: string, createdBy: string, input: CompanyInput): Promise<{ ok: true; company: CompanyRecord } | { ok: false; clash: CompanyClash }>;
  /** Changes only the fields given. A new name is copied to the text `company` of every linked lead. */
  update(orgId: string, id: string, input: Partial<CompanyInput>): Promise<{ ok: true; company: CompanyRecord } | { ok: false; clash: CompanyClash } | { ok: false; missing: true }>;
}
