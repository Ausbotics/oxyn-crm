import "server-only";
import type { Repositories } from "@/server/repositories";
import { checkEmail, splitEmail } from "@/lib/outreach/check";
import { outreachMetrics } from "@/lib/outreach/metrics";
import { assess, fill, firstNameOf, isSendable, researchFlags, statusOf, type Assessment, type CompanyServiceFact, type MapOptions, type OutreachCompany, type OutreachLead, type Sender } from "@/lib/outreach/mapping";
import type { OutreachLeadRow } from "@/server/repositories/contracts/outreach";
import { REGIONS, RULEBOOK_VERSION, STAFF_RANGE, type Spelling, type Step } from "@/lib/outreach/rulebook";
import { TEMPLATES, slotsOf, templateByKey } from "@/lib/outreach/templates";
import { NO_SIGNATURE, signatureFor, signatureOut, type Signature } from "@/lib/outreach/signatures";
import { emailHtml, signatureHtml } from "@/lib/outreach/signature-html";
import type { OutreachStatus } from "@/lib/outreach/status";
import type { Ctx } from "./base";

export class OutreachError extends Error {}

/** Leads per batch at most, leads read per query, and leads looked at per call before handing back a cursor. */
const BATCH_MAX = 50;
const PAGE = 200;
const SCAN_MAX = 5000;

/** What a complete profile needs, for the profile agent (§2, §6, §7). */
const PROFILE_RULES = {
  lead: { linkedin: "The person's LinkedIn profile URL (linkedin.com/in/...), if you can find it with confidence. Optional: leave it out rather than guess.", name: "Full name; the greeting uses the first name.", title: "Current job title. Only founders/MDs/CEOs and operations heads/COOs are emailed; say what the title is even if it rules them out." },
  company: {
    link: "Every lead needs a company: give company.name if it has none.",
    size: `Staff count or range, e.g. "11-50". We email ${STAFF_RANGE.min} to ${STAFF_RANGE.max} staff.`,
    industry: 'What the company does, e.g. "Medical communications". We only email medcom agencies.',
    website: "The company's website (the domain is taken from it).",
    country: `Where the company is. We email: ${Object.values(REGIONS).map((r) => r.label).join(", ")}.`,
  },
  services: "At least one service from the catalogue that the company offers. Map what its website describes onto the closest catalogue ids, even when their wording differs (e.g. 'branding, ad campaigns' is creative-content). Add source_url (the page that shows it) when you have one; it is optional.",
};

const profileLead = (l: OutreachLeadRow["lead"]) => ({
  id: l.id, email: l.email, name: l.name, title: l.title, company: l.company, country: l.country, city: l.city, phone: l.phone, website: l.website, linkedin: l.linkedin, tags: l.tags,
});

const isUrl = (v: string) => /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(v) && v.length <= 500;

export type ServiceChange = { serviceId: string; sourceUrl?: string | null; evidence?: string | null };

export class OutreachService {
  constructor(private readonly repos: Repositories) {}

  catalog() {
    return this.repos.outreach.services();
  }

  templates() {
    return TEMPLATES;
  }

  async companyServices(ctx: Ctx, companyId: string) {
    if (!(await this.repos.companies.find(ctx.orgId, companyId))) throw new OutreachError("That company wasn't found.");
    return this.repos.outreach.companyServices(ctx.orgId, companyId);
  }

  /** Adds (or updates) and removes service links. A source link is optional; every linked service counts as a fact. */
  async setCompanyServices(ctx: Ctx, companyId: string, add: ServiceChange[], remove: string[]) {
    const company = await this.repos.companies.find(ctx.orgId, companyId);
    if (!company) throw new OutreachError("That company wasn't found.");
    const known = new Set((await this.catalog()).map((s) => s.id));
    for (const a of add) {
      if (!known.has(a.serviceId)) throw new OutreachError(`Unknown service "${a.serviceId}". See list_services.`);
      const url = a.sourceUrl?.trim() || null;
      if (url && !isUrl(url)) throw new OutreachError(`"${url}" isn't a web link (http or https).`);
      const evidence = a.evidence?.replace(/\0/g, "").trim().slice(0, 300) || null;
      await this.repos.outreach.linkService(ctx.orgId, companyId, a.serviceId, { sourceUrl: url, evidence }, ctx.userId);
    }
    for (const id of remove) await this.repos.outreach.unlinkService(ctx.orgId, companyId, id);
    if (add.length || remove.length) {
      await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "company.services", targetType: "company", targetId: companyId, meta: { name: company.name, added: add.map((a) => a.serviceId), removed: remove } });
    }
    return this.repos.outreach.companyServices(ctx.orgId, companyId);
  }

  /**
   * The sender and their signature. A hardcoded signature (lib/outreach/signatures) wins; without one, a title
   * passed by the agent is used with the account name. With neither there is no signature, and nothing is drafted.
   */
  private async sender(ctx: Ctx, title: string | null): Promise<{ sender: Sender; signature: Signature | null }> {
    const user = await this.repos.users.findById(ctx.userId);
    const sig = signatureFor(user?.email, user?.name ?? ctx.userName);
    if (sig) return { sender: { userId: ctx.userId, firstName: sig.firstName, fullName: sig.fullName, title: sig.title }, signature: sig };
    const fullName = ctx.userName.trim();
    const sender: Sender = { userId: ctx.userId, firstName: firstNameOf(ctx.userName) ?? fullName, fullName, title: title?.trim() || null };
    return { sender, signature: sender.title ? { email: user?.email ?? "", firstName: sender.firstName, fullName, title: sender.title } : null };
  }

  private async loadOne(ctx: Ctx, leadId: string) {
    const lead = await this.repos.leads.find(ctx.orgId, leadId);
    if (!lead) throw new OutreachError("That lead wasn't found.");
    const company = lead.companyId ? await this.repos.companies.find(ctx.orgId, lead.companyId) : null;
    const [services, history] = await Promise.all([
      company ? this.repos.outreach.companyServices(ctx.orgId, company.id) : Promise.resolve([]),
      this.repos.outreach.history(ctx.orgId, lead.id, lead.email),
    ]);
    const mapLead: OutreachLead = {
      id: lead.id, email: lead.email, name: lead.name ?? null, title: lead.title ?? null, country: lead.country ?? null, tags: lead.tags ?? null,
      stage: lead.stage, state: lead.state, heldBy: lead.heldBy, verified: Boolean(lead.verifiedAt),
    };
    const mapCompany: OutreachCompany | null = company
      ? { id: company.id, name: company.name, size: company.size, country: company.country, website: company.website, domain: company.domain, industry: company.industry }
      : null;
    return { lead: mapLead, company: mapCompany, services, history };
  }

  /**
   * Walks the organization's leads oldest first, assesses each, and keeps those `want` accepts until `limit`.
   * Shared by the two batches; the cursor is an offset into the lead list.
   */
  private async scan<T>(
    ctx: Ctx,
    input: { limit?: number; cursor?: string | null },
    sender: Sender | null,
    opts: MapOptions,
    pick: (row: OutreachLeadRow, services: CompanyServiceFact[], a: Assessment) => T | null,
  ) {
    const limit = Math.min(BATCH_MAX, Math.max(1, Math.floor(input.limit ?? 20)));
    let offset = Math.max(0, Number.parseInt(input.cursor ?? "0", 10) || 0);
    const picked: T[] = [];
    let scanned = 0;
    let exhausted = false;
    while (picked.length < limit && scanned < SCAN_MAX) {
      const page = await this.repos.outreach.leadsPage(ctx.orgId, offset, PAGE);
      if (!page.length) {
        exhausted = true;
        break;
      }
      const [services, history] = await Promise.all([
        this.repos.outreach.servicesFor(ctx.orgId, page.flatMap((r) => (r.company ? [r.company.id] : []))),
        this.repos.outreach.historyFor(ctx.orgId, page.map((r) => ({ id: r.lead.id, email: r.lead.email }))),
      ]);
      let used = 0;
      for (const row of page) {
        used++;
        scanned++;
        const svc = row.company ? (services.get(row.company.id) ?? []) : [];
        const a = assess(row.lead, row.company, svc, history.get(row.lead.id) ?? { sent: [], drafts: [] }, sender, opts);
        const item = pick(row, svc, a);
        if (item !== null) picked.push(item);
        if (picked.length >= limit) break;
      }
      offset += used;
      if (page.length < PAGE && used === page.length) {
        exhausted = true;
        break;
      }
    }
    return { items: picked, nextCursor: exhausted ? null : String(offset) };
  }

  /**
   * The outreach status of each given lead, for the leads list: "verified" when someone vouched for the lead,
   * otherwise the profile status (research, ready, waiting, closed), the same as on the lead page.
   */
  async statuses(ctx: Ctx, leadIds: string[]): Promise<Map<string, OutreachStatus>> {
    const out = new Map<string, OutreachStatus>();
    const rows = await this.repos.outreach.leadsByIds(ctx.orgId, leadIds);
    if (!rows.length) return out;
    const [services, history] = await Promise.all([
      this.repos.outreach.servicesFor(ctx.orgId, rows.flatMap((r) => (r.company ? [r.company.id] : []))),
      this.repos.outreach.historyFor(ctx.orgId, rows.map((r) => ({ id: r.lead.id, email: r.lead.email }))),
    ]);
    for (const row of rows) {
      if (row.lead.verified) {
        out.set(row.lead.id, "verified");
        continue;
      }
      const svc = row.company ? (services.get(row.company.id) ?? []) : [];
      out.set(row.lead.id, statusOf(assess(row.lead, row.company, svc, history.get(row.lead.id) ?? { sent: [], drafts: [] }, null, {})));
    }
    return out;
  }

  /**
   * For the profile agent only: leads whose profile has gaps that research can fill, with what is missing.
   * Leads that are complete, closed or only waiting are not returned. Nothing about emails is included.
   */
  async researchBatch(ctx: Ctx, input: { limit?: number; cursor?: string | null }) {
    const { items, nextCursor } = await this.scan(ctx, input, null, {}, (row, svc, a) =>
      statusOf(a) !== "research"
        ? null
        : {
            lead: profileLead(row.lead),
            company: row.company ? { ...row.company } : null,
            services: svc.map((x) => ({ serviceId: x.serviceId, service: x.name, source: x.sourceUrl, evidence: x.evidence })),
            missing: researchFlags(a).map((f) => ({ field: `${f.on}.${f.field}`, level: f.level, message: f.message })),
          },
    );
    return {
      leads: items,
      count: items.length,
      nextCursor,
      profileRules: PROFILE_RULES,
      services: (await this.catalog()).map((x) => ({ id: x.id, name: x.name, category: x.category, description: x.description })),
      howToUse:
        "Research each lead and its company on the web, then call save_lead_profile once per lead with what you found: lead fields, company fields and services. Always read the company's website for what it offers and save every matching catalogue service (with the page that shows it, if you have it); a profile is not complete without at least one. Also save lead.linkedin (their LinkedIn profile URL) whenever you can find it, even though a profile is complete without it. Only write what research shows; leave a field out rather than guess. The result says whether the profile is now complete.",
    };
  }

  /** The profile agent's view of one lead after a save: complete or not, and what is still missing. No email content. */
  async profileStatus(ctx: Ctx, leadId: string) {
    const d = await this.loadOne(ctx, leadId);
    const a = assess(d.lead, d.company, d.services, d.history, null, {});
    const status = statusOf(a);
    return {
      status,
      complete: status === "ready" || status === "waiting",
      verified: a.verified,
      missing: researchFlags(a).map((f) => ({ field: `${f.on}.${f.field}`, level: f.level, message: f.message })),
      ...(a.verified ? { overridden: a.flags.filter((f) => f.overridden).map((f) => ({ field: `${f.on}.${f.field}`, message: f.message })) } : {}),
      ...(status === "closed" ? { closedBecause: a.flags.filter((f) => f.level === "blocker" && f.on !== "sequence").map((f) => f.message) } : {}),
      lead: { id: d.lead.id, name: d.lead.name, title: d.lead.title, email: d.lead.email, country: d.lead.country },
      company: d.company,
      services: d.services.map((x) => ({ serviceId: x.serviceId, service: x.name, source: x.sourceUrl, evidence: x.evidence })),
    };
  }

  /**
   * For the sending agent only: leads that are complete and due for their next email, each with its lead and
   * company details and everything that goes into that email. Leads still being researched are never here.
   */
  async batch(ctx: Ctx, input: { limit?: number; cursor?: string | null; step?: Step | null; senderTitle: string | null; opts?: MapOptions }) {
    const { sender, signature } = await this.sender(ctx, input.senderTitle);
    if (!signature) throw new OutreachError(`${NO_SIGNATURE(ctx.userName)} Or pass sender_title.`);
    const { items, nextCursor } = await this.scan(ctx, input, sender, input.opts ?? {}, (row, svc, a) => {
      if (statusOf(a) !== "ready" || (input.step && a.sequence.next !== input.step)) return null;
      const l = row.lead;
      return {
        lead: { id: l.id, name: l.name, firstName: a.firstName, title: l.title, email: l.email, country: l.country, city: l.city, phone: l.phone, website: l.website, linkedin: l.linkedin },
        company: row.company,
        services: svc.map((x) => ({ service: x.name, source: x.sourceUrl, evidence: x.evidence })),
        role: a.role,
        email: a.content,
        ...(a.verified ? { verified: true, overridden: a.flags.filter((f) => f.overridden).map((f) => f.message) } : {}),
      };
    });
    return {
      leads: items,
      count: items.length,
      nextCursor,
      signature: { ...signatureOut(signature)!, html: signatureHtml(signature) },
      templates: TEMPLATES.map((t) => ({ key: t.key, step: t.step, problem: t.problem, opener: t.opener, subject: t.subject, text: t.paragraphs.join("\n\n"), slots: slotsOf(t), note: t.note })),
      howToUse:
        "signature is the sender's hardcoded sign-off; email.signOff already uses it. For each lead, email.step says which email is next. Pick any template with that step; for email 1 and 2 use a problem from email.problems. Every {{slot}} is in email.slots or in that problem's slots ({{fact}} only if you pass a sourced fact to outreach_draft). Start with email.greeting, end with email.signOff; email 1's subject is the problem's subject, emails 2 and 3 use email.threadSubject. Then call outreach_draft with the lead and template to run the rulebook checks and log it; send only when ready is true.",
      rulebook: RULEBOOK_VERSION,
    };
  }

  /**
   * Fills the template the agent chose for the next email, runs every guardrail and logs the draft.
   * Returns what §17 asks for: subject, email, facts with sources, why this angle, checklist, doubts.
   */
  async draft(ctx: Ctx, leadId: string, templateKey: string, senderTitle: string | null, opts: MapOptions = {}) {
    const t = templateByKey(templateKey);
    if (!t) throw new OutreachError(`Unknown template "${templateKey}". See the templates in get_outreach_batch.`);
    const { sender, signature } = await this.sender(ctx, senderTitle);
    if (!signature) throw new OutreachError(`${NO_SIGNATURE(ctx.userName)} Or pass sender_title.`);
    const d = await this.loadOne(ctx, leadId);
    const a = assess(d.lead, d.company, d.services, d.history, sender, opts);
    const flags = a.flags.map((f) => ({ level: f.level, on: `${f.on}.${f.field}`, message: f.message, section: f.section }));
    if (!isSendable(a) || !d.company) return { ready: false, error: a.flags.filter((f) => f.level !== "warning" || f.field === "gap").map((f) => `${f.message} (§${f.section})`).join(" ") || "This lead isn't ready for outreach.", flags };
    const f = fill(a, t, sender);
    if ("error" in f) return { ready: false, error: f.error, flags };
    const draftId = await this.repos.outreach.saveDraft({
      orgId: ctx.orgId, leadId: d.lead.id, companyId: d.company.id, templateKey: f.templateKey, step: f.step, problem: f.problem,
      reader: a.role.reader!, voice: a.role.voice!, region: a.region, spelling: a.spelling, subject: f.subject, body: f.email,
      facts: f.facts, checks: f.checks, passed: f.passed, total: f.total, ready: f.ready, createdBy: ctx.userId,
    });
    return {
      draftId,
      ready: f.ready,
      subject: f.subject ?? "(reply in the email 1 thread)",
      email: f.email,
      /** The same email as HTML, ending with the HTML signature (logo, name, title). Send this when sending HTML. */
      emailHtml: emailHtml(f.email, signature),
      signature: { ...signatureOut(signature)!, html: signatureHtml(signature) },
      factsUsed: f.facts.map((x) => ({ fact: x.text, source: x.sourceUrl })),
      whyThisAngle: f.whyThisAngle,
      checklist: { passed: `${f.passed} of ${f.total}`, words: f.words, failed: f.checks.filter((c) => !c.pass).map((c) => ({ rule: `§${c.section} ${c.label}`, detail: c.detail })) },
      doubts: a.flags.map((x) => `${x.message} (§${x.section})`),
      meta: { template: f.templateKey, step: f.step, problem: f.problem, reader: a.role.reader, voice: a.role.voice, region: a.region, spelling: a.spelling, rulebook: RULEBOOK_VERSION },
    };
  }

  /** Runs the guardrails on an email someone wrote or changed by hand. */
  check(input: { step: Step; subject: string | null; email: string; senderFirstName: string; firstName: string; companyName: string; spelling: Spelling | null; sources: string[] }) {
    const parts = splitEmail(input.email, input.senderFirstName);
    const facts = input.sources.map((s) => ({ text: "Fact given by the sender", sourceUrl: s, kind: "fact" as const }));
    return checkEmail({ step: input.step, subject: input.subject, ...parts, firstName: input.firstName, companyName: input.companyName, senderFirstName: input.senderFirstName, facts, spelling: input.spelling });
  }

  async metrics(ctx: Ctx, days: number | null) {
    const since = days ? new Date(Date.now() - days * 86_400_000) : null;
    return outreachMetrics(await this.repos.outreach.draftFacts(ctx.orgId, since));
  }
}

