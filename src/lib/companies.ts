/** Companies that leads work at. leads.company (text) always mirrors the linked company's name. */

export const COMPANY_FIELDS = [
  { key: "name", label: "Name", max: 200 },
  { key: "domain", label: "Domain, e.g. acme.com", max: 253 },
  { key: "website", label: "Website", max: 200 },
  { key: "industry", label: "Industry", max: 200 },
  { key: "size", label: "Size, e.g. 11-50", max: 50 },
  { key: "phone", label: "Phone", max: 50 },
  { key: "linkedin", label: "LinkedIn URL", max: 200 },
  { key: "city", label: "City", max: 200 },
  { key: "country", label: "Country", max: 200 },
  { key: "notes", label: "Notes", max: 2000 },
] as const;

export type CompanyField = (typeof COMPANY_FIELDS)[number]["key"];
export type CompanyInput = { name: string } & Record<Exclude<CompanyField, "name">, string | null>;

export type CompanyRecord = CompanyInput & {
  id: string;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CompanyListItem = CompanyRecord & { leads: number };

/** One space between words, no spaces at the ends: how company names are compared (case ignored). */
export const tidyName = (v: string) => v.replace(/\0/g, "").replace(/\s+/g, " ").trim();

/** "https://www.Acme.com/about" -> "acme.com". Null when it isn't a plausible host. */
export function toDomain(v: string | null | undefined): string | null {
  if (!v) return null;
  const host = v.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").replace(/[/:?#].*$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(host) && host.length <= 253 ? host : null;
}

export type CleanCompany = { ok: true; value: Partial<CompanyInput> } | { ok: false; error: string; field: CompanyField };

/**
 * Cleans the fields present in raw (others are left out, so this serves both create and partial update).
 * Empty strings become null; the name may not be empty. A domain is taken from the website when none is given.
 */
export function cleanCompany(raw: Record<string, unknown>, opts: { requireName: boolean }): CleanCompany {
  const value: Partial<Record<CompanyField, string | null>> = {};
  for (const { key, max } of COMPANY_FIELDS) {
    if (!(key in raw) || raw[key] === undefined) continue;
    const v = raw[key];
    if (v !== null && typeof v !== "string") return { ok: false, error: `${key} must be text.`, field: key };
    const s = key === "name" ? tidyName(v ?? "") : (v ?? "").replace(/\0/g, "").trim();
    if (s.length > max) return { ok: false, error: `${key} is too long (up to ${max} characters).`, field: key };
    value[key] = s || null;
  }
  if (opts.requireName || "name" in value) {
    if (!value.name) return { ok: false, error: "Add the company's name.", field: "name" };
  }
  if (value.domain) {
    const d = toDomain(value.domain);
    if (!d) return { ok: false, error: "That domain doesn't look right. It should look like acme.com.", field: "domain" };
    value.domain = d;
  } else if (!("domain" in value) && value.website) {
    const d = toDomain(value.website);
    if (d) value.domain = d;
  }
  return { ok: true, value: value as Partial<CompanyInput> };
}
