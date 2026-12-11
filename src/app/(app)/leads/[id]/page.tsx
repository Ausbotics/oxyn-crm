import Link from "next/link";
import { notFound } from "next/navigation";
import { leadInteractions } from "@/app/lead-actions";
import { EditLead } from "@/components/leads/EditLead";
import { VerifiedToggle } from "@/components/leads/VerifiedToggle";
import { CardHead, Empty, PageHead } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { LEAD_FIELDS, STAGE_LABEL, type LeadField } from "@/lib/leads";
import { ctxOf, service } from "@/server/services/base";
import { LeadService } from "@/server/services/lead.service";
import { OutreachError, OutreachService } from "@/server/services/outreach.service";

const day = (d: Date | string | null | undefined) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null);

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const ctx = ctxOf(me);
  const lead = await (await service(LeadService)).find(ctx, id);
  if (!lead) notFound();

  const [interactions, profile] = await Promise.all([
    leadInteractions(id).catch(() => []),
    (await service(OutreachService)).profileStatus(ctx, id).catch((err) => {
      if (err instanceof OutreachError) return null;
      throw err;
    }),
  ]);

  const label = lead.name || lead.email;
  const heldBy = lead.heldBy ? (lead.heldBy === me.id ? "You" : "A teammate") : null;
  const details: Partial<Record<LeadField, string | null>> = Object.fromEntries(LEAD_FIELDS.map((f) => [f.key, lead[f.key] ?? null]));
  const tags = (lead.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  const rows: [string, React.ReactNode][] = [
    ["Name", lead.name],
    ["Email", lead.email],
    ["Job title", lead.title],
    ["Company", lead.companyId ? <Link href={`/companies/${lead.companyId}`}>{lead.company}</Link> : lead.company],
    ["Phone", lead.phone],
    ["Website", lead.website],
    ["City", lead.city],
    ["Country", lead.country],
    ["Industry", lead.industry],
    ["Source", lead.source],
    ["Tags", tags.length ? tags.join(", ") : null],
    ["Notes", lead.notes],
    ["State", lead.state],
    ["Held by", heldBy],
    ["Stage", lead.stage ? STAGE_LABEL[lead.stage] : null],
    ["Deal value", lead.dealValue != null ? lead.dealValue.toLocaleString("en-GB") : null],
    ["Close date", lead.closeOn],
    ["Added", day(lead.createdAt)],
    ["Contacted", day(lead.contactedAt)],
  ];

  return (
    <>
      <PageHead title={label} back={{ href: "/leads", label: "All leads" }} sub={[lead.title, lead.company].filter(Boolean).join(" at ") || undefined}>
        <EditLead id={lead.id} label={label} open={lead.state === "open"} details={details} />
      </PageHead>

      <section className="card" aria-label="Lead details">
        <CardHead title="Details" />
        <div className="tpl-pad">
          <dl className="cp-fields">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd style={{ whiteSpace: "pre-wrap" }}>{v || "—"}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="card" aria-label="Outreach profile">
        <CardHead title="Outreach profile" aside={profile ? profile.status : undefined} />
        <div className="tpl-pad">
          {lead.verifiedAt ? <p className="muted">Verified on {day(lead.verifiedAt)}.</p> : null}
          {profile ? (
            profile.missing.length === 0 ? (
              <p className="muted">Nothing is missing from this profile.</p>
            ) : (
              <ul>
                {profile.missing.map((m) => (
                  <li key={m.field}>
                    <strong>{m.field}</strong>: {m.message}
                  </li>
                ))}
              </ul>
            )
          ) : (
            <p className="muted">The outreach status isn't available for this lead.</p>
          )}
          <VerifiedToggle leadId={lead.id} verified={Boolean(lead.verifiedAt)} since={day(lead.verifiedAt)} />
        </div>
      </section>

      <section className="card" aria-label="Interactions">
        <CardHead title="Interactions" />
        {interactions.length === 0 ? (
          <Empty small title="No touchpoints logged yet" />
        ) : (
          <div className="a-list">
            {interactions.map((i) => (
              <div className="a-row" key={i.id}>
                <div className="a-row-main">
                  <span className="a-row-title">{i.channel}</span>
                  <span className="a-row-sub" style={{ whiteSpace: "normal" }}>{i.note}</span>
                </div>
                <span className="a-row-sub">
                  {day(i.happenedAt)}
                  {i.userName ? ` · ${i.userName}` : ""}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
