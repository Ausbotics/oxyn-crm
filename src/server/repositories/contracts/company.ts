import type { CompanyInput, CompanyListItem, CompanyRecord } from "@/lib/companies";

export type CompanyListFilter = { q?: string; industry?: string; size?: string; country?: string };
export type CompanyChoices = { industries: string[]; sizes: string[]; countries: string[] };

/** "name" or "domain": which unique field another company in the organization already uses. */
export type CompanyClash = "name" | "domain";

export interface CompanyRepository {
  /** industry, size and country match exactly (as stored); q matches name or domain. */
  list(orgId: string, opts: CompanyListFilter & { limit: number; offset: number }): Promise<{ total: number; rows: CompanyListItem[] }>;
  /** The values in use for each filter, most common first, for the filter pills. */
  choices(orgId: string): Promise<CompanyChoices>;
  find(orgId: string, id: string): Promise<CompanyRecord | null>;
  create(orgId: string, createdBy: string, input: CompanyInput): Promise<{ ok: true; company: CompanyRecord } | { ok: false; clash: CompanyClash }>;
  /** Changes only the fields given. A new name is copied to the text `company` of every linked lead. */
  update(orgId: string, id: string, input: Partial<CompanyInput>): Promise<{ ok: true; company: CompanyRecord } | { ok: false; clash: CompanyClash } | { ok: false; missing: true }>;
}
