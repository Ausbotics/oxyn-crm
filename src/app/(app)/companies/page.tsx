import "@/app/styles/leads.css";
import Link from "next/link";
import { CompanyFilters } from "@/components/companies/CompanyFilters";
import { hue } from "@/components/leads/lead-format";
import { Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { COMPANIES_PAGE_SIZE, CompanyService } from "@/server/services/company.service";
import { ctxOf, service } from "@/server/services/base";

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const nf = (n: number) => n.toLocaleString("en-GB");

export default async function CompaniesPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 100);
  const country = one(sp.country).trim().slice(0, 100);
  const page = Math.max(1, Math.min(100_000, Number.parseInt(one(sp.page), 10) || 1));
  const companies = await service(CompanyService);
  const [{ total, rows }, countries] = await Promise.all([companies.list(ctxOf(me), { q, country, page }), companies.countries(ctxOf(me))]);
  const from = (page - 1) * COMPANIES_PAGE_SIZE + 1;
  const to = Math.min(page * COMPANIES_PAGE_SIZE, total);
  const href = (p: number) => {
    const s = new URLSearchParams({ ...(q ? { q } : {}), ...(country ? { country } : {}), ...(p > 1 ? { page: String(p) } : {}) }).toString();
    return s ? `/companies?${s}` : "/companies";
  };
  const narrowed = Boolean(q || country);
  const what = [q && `matching "${q}"`, country && `in ${country}`].filter(Boolean).join(" ");

  return (
    <>
      <PageHead title="Companies" sub={`${nf(total)} ${total === 1 ? "company" : "companies"}${what ? ` ${what}` : ""}, A to Z`} />

      <section className="card co-card" aria-label="Companies">
        <div className="co-bar">
          <CompanyFilters q={q} country={country} countries={countries} />
        </div>

        {rows.length === 0 ? (
          <Empty title={narrowed ? "No companies match" : "No companies yet"} action={narrowed ? <Link href="/companies" className="a-btn a-btn-sm a-btn-ghost">Show all companies</Link> : undefined}>
            {narrowed ? "Try another search or country." : "Companies appear here when you add a lead with a company, or add one yourself."}
          </Empty>
        ) : (
          <div className="co-table" role="table" aria-label="Companies">
            <div className="co-tr co-thead" role="row">
              <span role="columnheader">Company</span>
              <span role="columnheader" className="co-c-domain">Domain</span>
              <span role="columnheader" className="co-c-industry">Industry</span>
              <span role="columnheader" className="co-c-size">Size</span>
              <span role="columnheader" className="co-c-city">City</span>
              <span role="columnheader" className="co-c-country">Country</span>
              <span role="columnheader" className="co-num">
                Leads
              </span>
            </div>
            {rows.map((c) => {
              const cell = (v: string | null | undefined, col: string) => (
                <span role="cell" className={`co-cell ${col}${v ? "" : " co-none"}`} title={v || undefined}>
                  {v || "—"}
                </span>
              );
              return (
                <div className="co-tr co-row" role="row" key={c.id}>
                  <span role="cell" className="co-who">
                    <span className={`a-avatar co-avatar ${hue(c.id)}`} aria-hidden="true">
                      {c.name.trim()[0]?.toUpperCase() ?? "?"}
                    </span>
                    <span className="co-names">
                      <Link href={`/companies/${c.id}`} className="co-name" title={c.name}>
                        {c.name}
                      </Link>
                      <span className="co-sub">{[c.industry, [c.city, c.country].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}</span>
                    </span>
                  </span>
                  {cell(c.domain, "co-c-domain")}
                  {cell(c.industry, "co-c-industry")}
                  {cell(c.size, "co-c-size")}
                  {cell(c.city, "co-c-city")}
                  {cell(c.country, "co-c-country")}
                  <span role="cell" className="co-num">
                    <span className={`co-count${c.leads ? "" : " co-count-zero"}`}>
                      {nf(c.leads)}
                      <span className="sr-only"> {c.leads === 1 ? "lead" : "leads"}</span>
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {total > 0 && (
          <div className="lq-foot co-foot">
            <span className="a-muted-text">
              Showing {nf(from)}–{nf(to)} of {nf(total)}
            </span>
            <span className="lq-pager">
              {page > 1 && (
                <Link href={href(page - 1)} className="a-btn a-btn-ghost a-btn-sm">
                  Previous
                </Link>
              )}
              {to < total && (
                <Link href={href(page + 1)} className="a-btn a-btn-ghost a-btn-sm">
                  Next
                </Link>
              )}
            </span>
          </div>
        )}
      </section>
    </>
  );
}
