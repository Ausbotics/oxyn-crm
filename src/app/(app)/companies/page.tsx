import "@/app/styles/leads.css";
import Link from "next/link";
import { CardHead, Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { COMPANIES_PAGE_SIZE, CompanyService } from "@/server/services/company.service";
import { ctxOf, service } from "@/server/services/base";

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function CompaniesPage({ searchParams }: { searchParams: SP }) {
  const me = await requireUser();
  const sp = await searchParams;
  const q = one(sp.q).trim().slice(0, 100);
  const page = Math.max(1, Math.min(100_000, Number.parseInt(one(sp.page), 10) || 1));
  const { total, rows } = await (await service(CompanyService)).list(ctxOf(me), { q, page });
  const from = (page - 1) * COMPANIES_PAGE_SIZE + 1;
  const to = Math.min(page * COMPANIES_PAGE_SIZE, total);
  const href = (p: number) => `/companies?${new URLSearchParams({ ...(q ? { q } : {}), ...(p > 1 ? { page: String(p) } : {}) }).toString()}`;

  return (
    <>
      <PageHead title="Companies" sub={`${total.toLocaleString("en-GB")} ${total === 1 ? "company" : "companies"}${q ? ` matching "${q}"` : ""}, A to Z`} />
      <section className="card" aria-label="Companies">
        <CardHead title="All companies">
          <form className="a-search" action="/companies" role="search">
            <input type="search" name="q" defaultValue={q} placeholder="Search by name or domain" aria-label="Search companies by name or domain" />
          </form>
        </CardHead>
        {rows.length === 0 ? (
          <Empty title={q ? "No companies match that search" : "No companies yet"} />
        ) : (
          <div className="a-list">
            {rows.map((c) => (
              <div className="a-row" key={c.id}>
                <div className="a-row-main">
                  <Link href={`/companies/${c.id}`} className="a-row-title">
                    {c.name}
                  </Link>
                  <span className="a-row-sub">{[c.domain, c.industry, [c.city, c.country].filter(Boolean).join(", ")].filter(Boolean).join(" · ") || "No details yet"}</span>
                </div>
                <span className="pill">
                  {c.leads} {c.leads === 1 ? "lead" : "leads"}
                </span>
              </div>
            ))}
          </div>
        )}
        {total > 0 && (
          <div className="lq-foot">
            <span className="a-muted-text">
              Showing {from.toLocaleString("en-GB")}–{to.toLocaleString("en-GB")} of {total.toLocaleString("en-GB")}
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
