import "@/app/styles/leads.css";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EditCompany } from "@/components/companies/EditCompany";
import { FieldGroups, linkedinLabel, QuickLinks, webHref, webLabel } from "@/components/record/Record";
import { Avatar, CardHead, Empty, PageHead, Stat, Stats } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { COMPANY_FIELDS, type CompanyField } from "@/lib/companies";
import { STAGE_LABEL } from "@/lib/leads";
import { ctxOf, service } from "@/server/services/base";
import { CompanyService } from "@/server/services/company.service";
import { OutreachError, OutreachService } from "@/server/services/outreach.service";

const day = (d: Date | null | undefined) => (d ? d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null);

const STATE_PILL = { open: ["Open", ""], held: ["Held", "pill-pending"], contacted: ["Contacted", "pill-ok"] } as const;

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
  const place = [company.city, company.country].filter(Boolean).join(", ");
  const contacted = leads.rows.filter((l) => l.state === "contacted").length;
  const inPlay = leads.rows.filter((l) => l.stage).length;

  return (
    <div className="lead-split">
      {/* Left: the company, its numbers, people and services; scrolls with the page. Right: details and notes; stays in view and scrolls on its own. */}
      <div className="lead-pane">
      <PageHead
        title={company.name}
        back={{ href: "/companies", label: "All companies" }}
        sub={[company.industry, place].filter(Boolean).join(" · ") || undefined}
        tag={company.size ? <span className="pill">{company.size} staff</span> : undefined}
      />

      <QuickLinks
        items={[
          { k: "Web", v: company.website ? webLabel(company.website) : company.domain, href: webHref(company.website ?? company.domain), external: true },
          { k: "Phone", v: company.phone, href: company.phone ? `tel:${company.phone.replace(/[^\d+]/g, "")}` : null },
          { k: "LinkedIn", v: company.linkedin ? linkedinLabel(company.linkedin) : null, href: webHref(company.linkedin), external: true },
        ]}
      />

      <Stats label="Company summary" cols={4}>
        <Stat label="Leads" value={leads.total} sub={leads.total === 1 ? "person" : "people"} />
        <Stat label="Contacted" value={contacted} sub={leads.total ? `${Math.round((contacted / Math.max(1, leads.rows.length)) * 100)}% of leads` : undefined} />
        <Stat label="In the pipeline" value={inPlay} sub="with a stage" />
        <Stat label="Services" value={services.length} sub={services.length ? "linked" : "none linked yet"} />
      </Stats>

          <section className="card" aria-label="Leads">
            <CardHead title="People" aside={`${leads.total} at this company`} />
            {leads.rows.length === 0 ? (
              <Empty small title="No leads at this company" />
            ) : (
              <div className="a-list rec-people">
                {leads.rows.map((l) => {
                  const [label, pill] = STATE_PILL[l.state];
                  return (
                    <div className="a-row" key={l.id}>
                      <Avatar name={l.name || l.email} />
                      <div className="a-row-main">
                        <Link href={`/leads/${l.id}`} className="a-row-title">
                          {l.name || l.email}
                        </Link>
                        <span className="a-row-sub">{[l.title, l.name ? l.email : null].filter(Boolean).join(" · ")}</span>
                      </div>
                      <span className="rec-tags">
                        {l.stage && <span className="pill pill-blue">{STAGE_LABEL[l.stage]}</span>}
                        <span className={`pill ${pill}`}>{label}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            {leads.total > leads.rows.length && <p className="quiet-note">Showing {leads.rows.length} of {leads.total} leads.</p>}
          </section>

          <section className="card" aria-label="Services">
            <CardHead title="Services" aside={`${services.length} linked`} />
            {services.length === 0 ? (
              <Empty small title="No services linked yet">The profile agent links the services this company offers from its website.</Empty>
            ) : (
              <div className="rec-pad">
                <div className="rec-chips">
                  {services.map((s) => (
                    <div className="rec-chip" key={s.serviceId}>
                      <strong>{s.name}</strong>
                      {s.evidence && <span>{s.evidence}</span>}
                      {s.sourceUrl && (
                        <a href={s.sourceUrl} target="_blank" rel="noopener noreferrer">
                          Source
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
      </div>

      <aside className="lead-pane lead-pane-side" aria-label="Company details and notes">
          <section className="card" aria-label="Company details">
            <CardHead title="Details">
              <EditCompany id={company.id} name={company.name} values={values} />
            </CardHead>
            <FieldGroups
              groups={[
                { title: "About", rows: [["Industry", company.industry], ["Size", company.size], ["Location", place || null]] },
                {
                  title: "Online",
                  rows: [
                    ["Domain", company.domain],
                    ["Website", company.website ? <a href={webHref(company.website)!} target="_blank" rel="noopener noreferrer">{webLabel(company.website)}</a> : null],
                    ["LinkedIn", company.linkedin ? <a href={webHref(company.linkedin)!} target="_blank" rel="noopener noreferrer">{webLabel(company.linkedin)}</a> : null],
                    ["Phone", company.phone],
                  ],
                },
                { title: "Record", rows: [["Added", day(company.createdAt)], ["Updated", day(company.updatedAt)]] },
              ]}
            />
          </section>

          {company.notes && (
            <section className="card" aria-label="Notes">
              <CardHead title="Notes" />
              <div className="rec-pad">
                <p className="rec-notes">{company.notes}</p>
              </div>
            </section>
          )}
      </aside>
    </div>
  );
}
