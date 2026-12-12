/** The companies list's URL state: search, the three filter pills and the page. */
export type CompanyFilters = { q: string; industry: string; size: string; country: string; page: number };

export const COMPANY_FILTER_KEYS = ["industry", "size", "country"] as const;

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => ((Array.isArray(v) ? v[0] : v) ?? "").trim().slice(0, 100);

export function readCompanyFilters(sp: SP): CompanyFilters {
  return {
    q: one(sp.q),
    industry: one(sp.industry),
    size: one(sp.size),
    country: one(sp.country),
    page: Math.max(1, Math.min(100_000, Number.parseInt(one(sp.page), 10) || 1)),
  };
}

/** The query string for f with patch applied; empty values and page 1 are left out. */
export function companiesQuery(f: CompanyFilters, patch: Partial<Record<keyof CompanyFilters, string | number>> = {}): string {
  const merged = { ...f, ...patch };
  const p = new URLSearchParams();
  for (const k of ["q", ...COMPANY_FILTER_KEYS] as const) if (merged[k]) p.set(k, String(merged[k]));
  if (Number(merged.page) > 1) p.set("page", String(merged.page));
  return p.toString();
}

export function companiesHref(f: CompanyFilters, patch: Partial<Record<keyof CompanyFilters, string | number>> = {}): string {
  const s = companiesQuery(f, patch);
  return s ? `/companies?${s}` : "/companies";
}
