import "@/app/styles/leads.css";
import Link from "next/link";
import { CompanySearch } from "@/components/companies/CompanySearch";
import { COMPANY_FILTER_KEYS, companiesHref, companiesQuery, readCompanyFilters } from "@/components/companies/company-filters";
import { FilterBar, type FilterChoice } from "@/components/leads/FilterBar";
import { hue } from "@/components/leads/lead-format";
import { PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { COMPANIES_PAGE_SIZE, CompanyService } from "@/server/services/company.service";
import { ctxOf, service } from "@/server/services/base";

type SP = Promise<Record<string, string | string[] | undefined>>;
const nf = (n: number) => n.toLocaleString("en-GB");

const CLEAR = { q: "", page: "", ...Object.fromEntries(COMPANY_FILTER_KEYS.map((k) => [k, ""])) };

export default async function CompaniesPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const f = readCompanyFilters(await searchParams);
  const companies = await service(CompanyService);
  const [{ total, rows }, choices] = await Promise.all([companies.list(ctxOf(me), f), companies.choices(ctxOf(me))]);
  const from = (f.page - 1) * COMPANIES_PAGE_SIZE + 1;
  const to = Math.min(f.page * COMPANIES_PAGE_SIZE, total);
  const narrowed = Boolean(f.q || f.industry || f.size || f.country);

  const opts = (xs: string[]) => xs.map((v) => ({ value: v, label: v }));
  const picks: FilterChoice[] = [
    { key: "industry", label: "Industry", value: f.industry, options: opts(choices.industries) },
    { key: "size", label: "Size", value: f.size, options: opts(choices.sizes) },
    { key: "country", label: "Country", value: f.country, options: opts(choices.countries) },
  ];

  return (
    <div className="a-page lq">
      <div className="a-col-main">
        <PageHead title="Companies" sub={`${nf(total)} ${total === 1 ? "company" : "companies"}${narrowed ? " match" : ""}, A to Z`} />

        <section className="a-section lq-section" aria-label="Companies">
          <div className="lq-toolbar co-toolbar">
            <CompanySearch f={f} />
          </div>
          <FilterBar key={companiesQuery({ ...f, page: 1 })} action="/companies" show="" q={f.q} choices={picks} clearHref={companiesHref(f, { ...CLEAR, q: f.q })} />

          {rows.length === 0 ? (
            <div className="a-card lq-empty">
              <h3 className="a-title a-title-md">{narrowed ? "Nothing matches" : "No companies yet"}</h3>
              <p>{narrowed ? "No companies fit what you picked. Try other words or take a filter off." : "Companies appear here when you add a lead with a company, or add one yourself."}</p>
              {narrowed && (
                <div className="lq-empty-acts">
                  <Link href="/companies" className="a-btn a-btn-ghost">
                    Show all companies
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="a-card lq-list co-list">
              <div className="a-list">
                <div className="lq-thead" aria-hidden="true">
                  <span className="lq-th-lead">Company</span>
                  <span>Industry</span>
                  <span>Location</span>
                  <span className="co-num">Leads</span>
                </div>
                {rows.map((c) => {
                  const where = [c.city, c.country].filter(Boolean).join(", ");
                  return (
                    <div className="a-row lq-row co-lrow" key={c.id}>
                      <span className={`a-avatar ${hue(c.id)}`} aria-hidden="true">
                        {c.name.trim()[0]?.toUpperCase() ?? "?"}
                      </span>
                      <div className="a-row-main lq-main">
                        <Link href={`/companies/${c.id}`} className="a-row-title co-name" title={c.name}>
                          {c.name}
                        </Link>
                        <span className="a-row-sub" title={c.domain ?? undefined}>
                          {c.domain || <span className="lq-none">No domain</span>}
                        </span>
                      </div>
                      <div className="lq-co">
                        <span className="lq-co-name" title={c.industry ?? undefined}>
                          {c.industry || <span className="lq-none">No industry</span>}
                        </span>
                        {c.size && (
                          <span className="lq-co-sub" title={c.size}>
                            {c.size}
                          </span>
                        )}
                      </div>
                      <div className="lq-co">
                        <span className="lq-co-name" title={where || undefined}>
                          {c.country || <span className="lq-none">No location</span>}
                        </span>
                        {c.city && (
                          <span className="lq-co-sub lq-co-place" title={c.city}>
                            {c.city}
                          </span>
                        )}
                      </div>
                      <span className="co-num">
                        <span className={`co-count${c.leads ? "" : " co-count-zero"}`}>
                          {nf(c.leads)}
                          <span className="sr-only"> {c.leads === 1 ? "lead" : "leads"}</span>
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="lq-foot">
                <span className="a-muted-text">
                  Showing {nf(from)}–{nf(to)} of {nf(total)}
                </span>
                <span className="lq-pager">
                  {f.page > 1 && (
                    <Link href={companiesHref(f, { page: f.page - 1 })} className="a-btn a-btn-ghost a-btn-sm">
                      Previous
                    </Link>
                  )}
                  {to < total && (
                    <Link href={companiesHref(f, { page: f.page + 1 })} className="a-btn a-btn-ghost a-btn-sm">
                      Next
                    </Link>
                  )}
                </span>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
