import "@/app/styles/leads.css";
import Link from "next/link";
import { notFound } from "next/navigation";
import { leadInteractions } from "@/app/lead-actions";
import { EditLead } from "@/components/leads/EditLead";
import { VerifiedToggle } from "@/components/leads/VerifiedToggle";
import { AccessLinks, type AccessLinkItem } from "@/components/leads/AccessLinks";
import { accessLinkStatus, linkHours } from "@/lib/access-links";
import { AccessLinkService } from "@/server/services/access-link.service";
import { LeadDrafts, type DraftItem, type Keyword } from "@/components/leads/LeadDrafts";
import { greetingName, shortCompanyName, unfilled } from "@/lib/email-drafts";
import { signatureFor, withSignature } from "@/lib/outreach/signatures";
import { EmailDraftService } from "@/server/services/email-draft.service";
import { TrackButton } from "@/components/TrackEmail";
import { EmailChainTree } from "@/components/email/EmailChainTree";
import { chainsFrom } from "@/lib/email-chains";
import { TemplateService } from "@/server/services/template.service";
import { CardHead, Empty, PageHead } from "@/components/ui";
import { FieldGroups, linkedinLabel, QuickLinks, webHref, webLabel } from "@/components/record/Record";
import { requireUser } from "@/lib/auth";
import { LEAD_FIELDS, STAGE_LABEL, type LeadField } from "@/lib/leads";
import { ctxOf, isManager, service } from "@/server/services/base";
import { LeadService } from "@/server/services/lead.service";
import { OutreachError, OutreachService } from "@/server/services/outreach.service";

const day = (d: Date | string | null | undefined) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null);

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const ctx = ctxOf(me);
  const lead = await (await service(LeadService)).find(ctx, id);
  if (!lead) notFound();

  const accessLinks = await service(AccessLinkService);
  const [interactions, profile, drafts, templates, services, links] = await Promise.all([
    leadInteractions(id).catch(() => []),
    (await service(OutreachService)).profileStatus(ctx, id).catch((err) => {
      if (err instanceof OutreachError) return null;
      throw err;
    }),
    (await service(EmailDraftService)).listForLead(ctx, id),
    (await service(TemplateService)).list(ctx),
    lead.companyId
      ? (await service(OutreachService)).companyServices(ctx, lead.companyId).catch((err) => {
          if (err instanceof OutreachError) return [];
          throw err;
        })
      : Promise.resolve([]),
    accessLinks.configured(ctx) ? accessLinks.list(ctx, id) : Promise.resolve([]),
  ]);
  const now = new Date();
  const linkItems: AccessLinkItem[] = links.map((l) => ({
    id: l.id,
    url: l.url,
    status: accessLinkStatus(l, now),
    createdAt: l.createdAt.toISOString(),
    expiresAt: l.expiresAt.toISOString(),
    hours: linkHours(l),
    revokedAt: l.revokedAt ? l.revokedAt.toISOString() : null,
    by: l.createdBy === me.id ? "you" : l.createdByName,
    revokedBy: l.revokedByName,
  }));
  const draftItems: DraftItem[] = drafts.map((d) => ({
    id: d.id,
    subject: d.subject || (d.body.trim() ? "" : (d.label ?? "")),
    written: Boolean(d.body.trim() || d.templateName),
    body: d.body,
    status: d.status,
    type: d.type,
    templateName: d.templateName,
    author: d.createdBy === me.id ? "You" : d.authorName,
    when: day(d.sentAt ?? d.createdAt) ?? "",
    canChange: d.createdBy === me.id || isManager(ctx),
    ...(() => {
      const sig = signatureFor(d.authorEmail, d.authorName);
      // Older drafts were saved without the signature; show them as they will be sent.
      const text = sig ? withSignature(d.body, sig) : d.body;
      return { text, signed: Boolean(sig), placeholder: Boolean(sig?.placeholder) };
    })(),
    unfilled: unfilled(`${d.subject}\n${d.body}`),
  }));

  const label = lead.name || lead.email;
  const heldBy = lead.heldBy ? (lead.heldBy === me.id ? "You" : "A teammate") : null;
  const details: Partial<Record<LeadField, string | null>> = Object.fromEntries(LEAD_FIELDS.map((f) => [f.key, lead[f.key] ?? null]));
  const tags = (lead.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  const place = [lead.city, lead.country].filter(Boolean).join(", ");
  const companyLink = lead.companyId ? <Link href={`/companies/${lead.companyId}`}>{lead.company}</Link> : lead.company;
  const openDrafts = drafts.filter((d) => d.status === "draft").length;
  const website = lead.website ?? profile?.company?.website ?? null;
  const mySig = signatureFor(me.email, me.name);
  const companyName = profile?.company?.name ?? lead.company;
  const short = shortCompanyName(companyName);
  const kw = (group: string, label: string, value: string | null | undefined): Keyword[] => (value ? [{ group, label, value }] : []);
  const keywords: Keyword[] = [
    ...kw("Person", "First name", greetingName(lead.name)),
    ...kw("Person", "Full name", lead.name),
    ...kw("Person", "Job title", lead.title),
    ...kw("Company", "Short name", short),
    ...(companyName !== short ? kw("Company", "Full name", companyName) : []),
    ...kw("Company", "City", lead.city ?? null),
    ...services.map((sv) => ({ group: "Services", label: sv.name, value: sv.phrase })),
  ];

  const stateTag =
    lead.state === "contacted" ? (
      <span className="pill pill-ok">Contacted</span>
    ) : lead.state === "held" ? (
      <span className="pill pill-pending">Held{heldBy ? ` by ${heldBy === "You" ? "you" : "a teammate"}` : ""}</span>
    ) : (
      <span className="pill">Open</span>
    );
  // Logging from here follows the lead list's rules: the first email to an open lead (or one you hold), your
  // logged draft if there is one, else a follow-up once you've contacted them (you pick which email it follows).
  const mine = lead.heldBy === me.id;
  const pick = { id: lead.id, email: lead.email, name: lead.name ?? null, company: lead.company ?? null, title: lead.title ?? null, city: lead.city ?? null, country: lead.country ?? null, industry: lead.industry ?? null };
  const logButton =
    lead.state === "open" || (lead.state === "held" && mine && !lead.emailId) ? (
      <TrackButton className="a-btn a-btn-sm" lead={pick}>
        Log an email
      </TrackButton>
    ) : lead.state === "held" && mine && lead.emailId ? (
      <Link href={`/emails/${lead.emailId}`} className="a-btn a-btn-sm">
        Finish logged email
      </Link>
    ) : lead.state === "contacted" && mine ? (
      <TrackButton className="a-btn a-btn-sm" lead={pick} follow={{}}>
        Log a follow-up
      </TrackButton>
    ) : null;

  // Every email to this lead, as chains: what came first and what followed on from it.
  const chains = chainsFrom(drafts);

  const status = profile ? PROFILE_STATUS[profile.status] : null;
  // One outreach pill, shown beside the name and on the profile card: Verified wins over the profile status.
  const profilePill = lead.verifiedAt ? <span className="pill pill-ok">Verified</span> : status ? <span className={`pill ${status.pill}`}>{status.label}</span> : null;

  return (
    <div className="lead-split">
      {/* Left: who they are, drafts and touchpoints; scrolls with the page. Right: outreach and the record; stays in view and scrolls on its own. */}
      <div className="lead-pane">
      <PageHead
        title={label}
        back={{ href: "/leads", label: "All leads" }}
        sub={[lead.title, lead.company].filter(Boolean).join(" at ") || undefined}
        tag={
          <span className="rec-tags">
            {stateTag}
            {lead.stage && <span className="pill pill-blue">{STAGE_LABEL[lead.stage]}</span>}
            {profilePill}
          </span>
        }
      >
        {logButton}
      </PageHead>

      <QuickLinks
        items={[
          { k: "Email", v: lead.email, href: `mailto:${lead.email}`, copy: lead.email },
          { k: "Phone", v: lead.phone, href: lead.phone ? `tel:${lead.phone.replace(/[^\d+]/g, "")}` : null },
          { k: "LinkedIn", v: lead.linkedin ? linkedinLabel(lead.linkedin) : null, href: webHref(lead.linkedin), external: true },
          { k: "Web", v: website ? webLabel(website) : null, href: webHref(website), external: true },
          { k: "Based in", v: place || null },
        ]}
      />

          {chains.map((c) => (
            <EmailChainTree
              key={c[0].id}
              emails={c}
              title={chains.length > 1 ? `Email thread from ${day(c[0].createdAt)}` : "Email thread"}
            />
          ))}

          <section className="card" aria-label="Emails">
            <CardHead title="Emails" aside={openDrafts ? `${openDrafts} open` : "None open"} />
            <LeadDrafts leadId={lead.id} templates={templates.map((t) => ({ id: t.id, name: t.name, type: t.type }))} items={draftItems} keywords={keywords} mySignature={mySig ? { fullName: mySig.fullName, title: mySig.title, placeholder: mySig.placeholder } : null} />
          </section>

          <section className="card" aria-label="Interactions">
            <CardHead title="Interactions" aside={interactions.length ? `${interactions.length}` : undefined} />
            {interactions.length === 0 ? (
              <Empty small title="No touchpoints logged yet" />
            ) : (
              <ol className="rec-timeline">
                {interactions.map((i) => (
                  <li key={i.id}>
                    <div>
                      <div className="t-head">
                        <strong>{i.channel}</strong>
                        <span>{day(i.happenedAt)}</span>
                        {i.userName && <span>by {i.userName}</span>}
                      </div>
                      {i.note && <p>{i.note}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
      </div>

      <aside className="lead-pane lead-pane-side" aria-label="Outreach and details">
          <section className="card" aria-label="Outreach profile">
            <CardHead title="Outreach profile">{profilePill}</CardHead>
            <div className="rec-pad">
              {profile && status ? (
                <>
                  <p className="small muted">{status.help}</p>
                  {profile.missing.length > 0 && (
                    <div className="rec-group">
                      <h3>Still missing</h3>
                      <ul className="rec-missing">
                        {profile.missing.map((m) => (
                          <li key={m.field}>
                            <span>
                              <code>{m.field}</code> {m.message}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {profile.closedBecause && profile.closedBecause.length > 0 && (
                    <div className="rec-group">
                      <h3>Closed because</h3>
                      <ul className="rec-missing">
                        {profile.closedBecause.map((m) => (
                          <li key={m}>
                            <span>{m}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <p className="small muted">The outreach status isn&apos;t available for this lead.</p>
              )}
              <VerifiedToggle leadId={lead.id} verified={Boolean(lead.verifiedAt)} since={day(lead.verifiedAt)} />
            </div>
          </section>

          {accessLinks.configured(ctx) && (
            <section className="card" aria-label="Access links">
              <CardHead title="Access links" aside={linkItems.length ? `${linkItems.length}` : undefined} />
              <AccessLinks leadId={lead.id} items={linkItems} />
            </section>
          )}

          <section className="card" aria-label="Lead details">
            <CardHead title="Details">
              <EditLead id={lead.id} label={label} open={lead.state === "open"} details={details} />
            </CardHead>
            <FieldGroups
              groups={[
                {
                  title: "Person",
                  rows: [
                    ["Name", lead.name], ["Job title", lead.title], ["Email", lead.email], ["Phone", lead.phone],
                    ["LinkedIn", lead.linkedin ? <a href={webHref(lead.linkedin)!} target="_blank" rel="noopener noreferrer">{webLabel(lead.linkedin)}</a> : null],
                    ["Location", place || null],
                  ],
                },
                {
                  title: "Company",
                  rows: [
                    ["Company", companyLink],
                    ["Industry", lead.industry ?? profile?.company?.industry ?? null],
                    ["Size", profile?.company?.size ?? null],
                    ["Website", website ? <a href={webHref(website)!} target="_blank" rel="noopener noreferrer">{webLabel(website)}</a> : null],
                  ],
                },
                {
                  title: "Pipeline",
                  rows: [
                    ["Held by", heldBy],
                    ["Stage", lead.stage ? STAGE_LABEL[lead.stage] : null],
                    ["Deal value", lead.dealValue != null ? lead.dealValue.toLocaleString("en-GB") : null],
                    ["Close date", lead.closeOn],
                    ["Contacted", day(lead.contactedAt)],
                  ],
                },
                {
                  title: "Record",
                  rows: [
                    ["Source", lead.source],
                    ["Tags", tags.length ? <span className="rec-tags">{tags.map((t) => <span key={t} className="pill">{t}</span>)}</span> : null],
                    ["Added", day(lead.createdAt)],
                  ],
                },
              ]}
            />
          </section>

          {lead.notes && (
            <section className="card" aria-label="Notes">
              <CardHead title="Notes" />
              <div className="rec-pad">
                <p className="rec-notes">{lead.notes}</p>
              </div>
            </section>
          )}
      </aside>
    </div>
  );
}

const PROFILE_STATUS: Record<"research" | "ready" | "waiting" | "closed", { label: string; pill: string; help: string }> = {
  research: { label: "Needs research", pill: "pill-pending", help: "The profile agent fills these gaps before any outreach goes out." },
  ready: { label: "Ready", pill: "pill-ok", help: "The profile is complete and the next email is due." },
  waiting: { label: "Waiting", pill: "pill-blue", help: "The profile is complete; the next email isn't due yet." },
  closed: { label: "Closed", pill: "pill-paused", help: "This lead won't get outreach emails." },
};
