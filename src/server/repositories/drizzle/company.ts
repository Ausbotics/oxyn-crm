import { and, asc, desc, eq, ilike, isNotNull, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { companies, leads } from "@/db/schema";
import { newId } from "@/lib/ids";
import { COMPANY_FIELDS, type CompanyInput, type CompanyListItem, type CompanyRecord } from "@/lib/companies";
import { rowsOf } from "./email-parts/shared";
import type { CompanyChoices, CompanyClash, CompanyListFilter, CompanyRepository } from "../contracts/company";

const cols = {
  id: companies.id,
  name: companies.name,
  domain: companies.domain,
  website: companies.website,
  industry: companies.industry,
  size: companies.size,
  phone: companies.phone,
  linkedin: companies.linkedin,
  city: companies.city,
  country: companies.country,
  notes: companies.notes,
  createdBy: companies.createdBy,
  createdAt: companies.createdAt,
  updatedAt: companies.updatedAt,
};

const escapeLike = (v: string) => v.replace(/[\\%_]/g, "\\$&");

/** Which unique index a 23505 came from, or null for any other error. */
function clashOf(err: unknown): CompanyClash | null {
  const e = ((err as { cause?: unknown })?.cause ?? err) as { code?: string; constraint?: string; message?: string };
  if (e?.code !== "23505") return null;
  return `${e.constraint ?? ""} ${e.message ?? ""}`.includes("domain") ? "domain" : "name";
}

export class DrizzleCompanyRepository implements CompanyRepository {
  constructor(private readonly db: Db) {}

  async list(orgId: string, opts: CompanyListFilter & { limit: number; offset: number }): Promise<{ total: number; rows: CompanyListItem[] }> {
    const like = opts.q ? `%${escapeLike(opts.q)}%` : null;
    const where = and(
      eq(companies.orgId, orgId),
      like ? or(ilike(companies.name, like), ilike(companies.domain, like)) : undefined,
      opts.industry ? eq(companies.industry, opts.industry) : undefined,
      opts.size ? eq(companies.size, opts.size) : undefined,
      opts.country ? eq(companies.country, opts.country) : undefined,
    );
    // Outer columns spelled out: in a one-table select Drizzle leaves ${companies.id} unqualified, and inside the subquery "id" would mean l.id.
    const leadCount = sql<number>`(select count(*) from ${leads} l where l.org_id = "companies"."org_id" and l.company_id = "companies"."id")::int`;
    const [[count], rows] = await Promise.all([
      this.db.select({ n: sql<number>`count(*)::int` }).from(companies).where(where),
      this.db.select({ ...cols, leads: leadCount }).from(companies).where(where).orderBy(asc(sql`lower(${companies.name})`), asc(companies.id)).limit(opts.limit).offset(opts.offset),
    ]);
    return { total: Number(count?.n ?? 0), rows: rows.map((r) => ({ ...r, leads: Number(r.leads ?? 0) })) };
  }

  async choices(orgId: string): Promise<CompanyChoices> {
    const used = async (col: typeof companies.industry | typeof companies.size | typeof companies.country) => {
      const n = sql<number>`count(*)::int`;
      const rows = await this.db
        .select({ value: col, n })
        .from(companies)
        .where(and(eq(companies.orgId, orgId), isNotNull(col), sql`${col} <> ''`))
        .groupBy(col)
        .orderBy(desc(n), asc(col))
        .limit(300);
      return rows.map((r) => r.value!);
    };
    const [industries, sizes, countries] = await Promise.all([used(companies.industry), used(companies.size), used(companies.country)]);
    return { industries, sizes, countries };
  }

  async find(orgId: string, id: string): Promise<CompanyRecord | null> {
    const [row] = await this.db.select(cols).from(companies).where(and(eq(companies.orgId, orgId), eq(companies.id, id))).limit(1);
    return row ?? null;
  }

  async create(orgId: string, createdBy: string, input: CompanyInput) {
    try {
      const [row] = await this.db.insert(companies).values({ id: newId(), orgId, createdBy, ...input }).returning(cols);
      return { ok: true as const, company: row };
    } catch (err) {
      const clash = clashOf(err);
      if (clash) return { ok: false as const, clash };
      throw err;
    }
  }

  async update(orgId: string, id: string, input: Partial<CompanyInput>) {
    if (!(await this.find(orgId, id))) return { ok: false as const, missing: true as const };
    // Only known fields; their column names are the same as the field names.
    const set = COMPANY_FIELDS.filter(({ key }) => input[key] !== undefined).map(({ key }) => sql`${sql.identifier(key)} = ${input[key]}`);
    set.push(sql`updated_at = now()`);
    try {
      // One statement, so a rename and the copy of the name onto the leads happen together.
      const [row] = rowsOf<{ id: string }>(
        await this.db.execute(sql`
          with upd as (
            update ${companies} set ${sql.join(set, sql`, `)}
            where org_id = ${orgId} and id = ${id}
            returning id, name
          ),
          sync as (
            update ${leads} l set company = upd.name from upd
            where l.org_id = ${orgId} and l.company_id = upd.id and l.company is distinct from upd.name
            returning l.id
          )
          select id from upd`),
      );
      if (!row) return { ok: false as const, missing: true as const };
    } catch (err) {
      const clash = clashOf(err);
      if (clash) return { ok: false as const, clash };
      throw err;
    }
    const company = await this.find(orgId, id);
    return company ? { ok: true as const, company } : { ok: false as const, missing: true as const };
  }
}
