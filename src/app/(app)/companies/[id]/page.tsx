import Link from "next/link";
import { notFound } from "next/navigation";
import { EditCompany } from "@/components/companies/EditCompany";
import { CardHead, Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { COMPANY_FIELDS, type CompanyField } from "@/lib/companies";
import { ctxOf, service } from "@/server/services/base";
import { CompanyService } from "@/server/services/company.service";
import { OutreachError, OutreachService } from "@/server/services/outreach.service";

export default async function CompanyPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const ctx = ctxOf(me);
  const d = await (await service(CompanyService)).detail(ctx, id, 200);
  if (!d) notFound();
  const { company, leads } = d;
  let services: Awaited<ReturnType<OutreachService["companyServices"]>> = [];
  try {
    services = await (await service(OutreachService)).companyServices(ctx, id);
  } catch (err) {
    if (!(err instanceof OutreachError)) throw err;
  }
  const values = Object.fromEntries(COMPANY_FIELDS.map((f) => [f.key, company[f.key]])) as Record<CompanyField, string | null>;

  return (
    <>
      <PageHead title={company.name} back={{ href: "/companies", label: "All companies" }} sub={[company.domain, company.industry].filter(Boolean).join(" · ") || undefined} />

      <section className="card" aria-label="Company details">
        <CardHead title="Details" />
        <div className="tpl-pad">
          <dl className="cp-fields">
            {COMPANY_FIELDS.map((f) => (
              <div key={f.key}>
                <dt>{f.label}</dt>
                <dd>{company[f.key] || "—"}</dd>
              </div>
            ))}
          </dl>
          <EditCompany id={company.id} values={values} />
        </div>
      </section>

      <section className="card" aria-label="Services">
        <CardHead title="Services" aside={`${services.length} linked`} />
        {services.length === 0 ? (
          <Empty small title="No services linked yet" />
        ) : (
          <div className="a-list">
            {services.map((s) => (
              <div className="a-row" key={s.serviceId}>
                <div className="a-row-main">
                  <span className="a-row-title">{s.name}</span>
                  {s.evidence && <span className="a-row-sub" style={{ whiteSpace: "normal" }}>{s.evidence}</span>}
                </div>
                {s.sourceUrl && (
                  <a href={s.sourceUrl} target="_blank" rel="noopener noreferrer" className="a-btn a-btn-ghost a-btn-sm">
                    Source
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card" aria-label="Leads">
        <CardHead title="Leads" aside={`${leads.total} at this company`} />
        {leads.rows.length === 0 ? (
          <Empty small title="No leads at this company" />
        ) : (
          <div className="a-list">
            {leads.rows.map((l) => (
              <div className="a-row" key={l.id}>
                <div className="a-row-main">
                  <Link href={`/leads/${l.id}`} className="a-row-title">
                    {l.name || l.email}
                  </Link>
                  <span className="a-row-sub">{[l.name ? l.email : null, l.title].filter(Boolean).join(" · ")}</span>
                </div>
                <span className="pill">{l.state}</span>
              </div>
            ))}
          </div>
        )}
        {leads.total > leads.rows.length && <p className="quiet-note">Showing {leads.rows.length} of {leads.total} leads.</p>}
      </section>
    </>
  );
}
