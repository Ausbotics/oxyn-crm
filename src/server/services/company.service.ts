import "server-only";
import type { Repositories } from "@/server/repositories";
import { cleanCompany, type CompanyInput, type CompanyListItem, type CompanyRecord } from "@/lib/companies";
import type { LeadRecord } from "@/lib/leads";
import type { CompanyChoices, CompanyListFilter } from "@/server/repositories/contracts/company";
import type { Ctx } from "./base";

export const COMPANIES_PAGE_SIZE = 50;

const CLASH = {
  name: "Another company in your organization already has that name.",
  domain: "Another company in your organization already uses that domain.",
};

export type CompanyResult = { ok: true; company: CompanyRecord } | { ok: false; error: string };

/** Anyone in the organization can add and edit companies, the same as leads. */
export class CompanyService {
  constructor(private readonly repos: Repositories) {}

  async list(ctx: Ctx, opts: CompanyListFilter & { page?: number } = {}): Promise<{ total: number; page: number; rows: CompanyListItem[] }> {
    const page = Math.max(1, Math.floor(opts.page ?? 1));
    const clip = (v: string | undefined) => v?.trim().slice(0, 100) || undefined;
    const res = await this.repos.companies.list(ctx.orgId, {
      q: clip(opts.q),
      industry: clip(opts.industry),
      size: clip(opts.size),
      country: clip(opts.country),
      limit: COMPANIES_PAGE_SIZE,
      offset: (page - 1) * COMPANIES_PAGE_SIZE,
    });
    return { ...res, page };
  }

  choices(ctx: Ctx): Promise<CompanyChoices> {
    return this.repos.companies.choices(ctx.orgId);
  }

  find(ctx: Ctx, id: string): Promise<CompanyRecord | null> {
    return this.repos.companies.find(ctx.orgId, id);
  }

  async detail(ctx: Ctx, id: string, leadLimit = 50): Promise<{ company: CompanyRecord; leads: { total: number; rows: LeadRecord[] } } | null> {
    const company = await this.find(ctx, id);
    if (!company) return null;
    return { company, leads: await this.repos.leads.byCompany(ctx.orgId, id, Math.min(200, Math.max(1, leadLimit))) };
  }

  async create(ctx: Ctx, raw: Record<string, unknown>): Promise<CompanyResult> {
    const c = cleanCompany(raw, { requireName: true });
    if (!c.ok) return c;
    const input: CompanyInput = {
      name: c.value.name!, domain: null, website: null, industry: null, size: null, phone: null, linkedin: null, city: null, country: null, notes: null,
      ...c.value,
    };
    const res = await this.repos.companies.create(ctx.orgId, ctx.userId, input);
    if (!res.ok) return { ok: false, error: CLASH[res.clash] };
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "company.create", targetType: "company", targetId: res.company.id, meta: { name: res.company.name } });
    return res;
  }

  /** Changes only the fields in raw. Renaming also renames the company on its leads. */
  async update(ctx: Ctx, id: string, raw: Record<string, unknown>): Promise<CompanyResult> {
    const c = cleanCompany(raw, { requireName: false });
    if (!c.ok) return c;
    if (!Object.keys(c.value).length) return { ok: false, error: "Nothing to change." };
    const before = await this.find(ctx, id);
    if (!before) return { ok: false, error: "That company wasn't found." };
    const res = await this.repos.companies.update(ctx.orgId, id, c.value);
    if (!res.ok) return { ok: false, error: "clash" in res ? CLASH[res.clash] : "That company wasn't found." };
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "company.edit", targetType: "company", targetId: id, meta: { name: res.company.name, changed: Object.keys(c.value), ...(before.name !== res.company.name ? { from: before.name } : {}) } });
    return res;
  }
}
