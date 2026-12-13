import "server-only";
import type { Repositories } from "@/server/repositories";
import { cleanDraft, greetingName, MAX_OPEN_DRAFTS_PER_LEAD, prefill, shortCompanyName, unfilled, type EmailDraftRecord, type EmailDraftStatus } from "@/lib/email-drafts";
import { NO_SIGNATURE, signatureFor, signatureOut, withSignature } from "@/lib/outreach/signatures";
import { emailHtml, signatureHtml } from "@/lib/outreach/signature-html";
import { fillTemplate } from "@/lib/templates";
import type { FollowsOn } from "@/server/repositories/contracts/email-draft";
import { isManager, type Ctx } from "./base";

export type DraftResult = { ok: true; id: string } | { ok: false; error: string };

const iso = (d: Date | null) => (d ? d.toISOString() : null);

export class EmailDraftService {
  constructor(private readonly repos: Repositories) {}

  listForLead(ctx: Ctx, leadId: string): Promise<EmailDraftRecord[]> {
    return this.repos.emailDrafts.list(ctx.orgId, { leadId, limit: 50 });
  }

  /** A new draft for a lead, filled from a saved template (or blank). The author edits it before the agent sends it. */
  async create(ctx: Ctx, leadId: string, templateId: string | null): Promise<DraftResult> {
    const lead = await this.repos.leads.find(ctx.orgId, leadId);
    if (!lead) return { ok: false, error: "That lead wasn't found." };
    if ((await this.repos.emailDrafts.countOpen(ctx.orgId, leadId)) >= MAX_OPEN_DRAFTS_PER_LEAD)
      return { ok: false, error: `A lead can have ${MAX_OPEN_DRAFTS_PER_LEAD} open drafts. Send or discard one first.` };
    const user = await this.repos.users.findById(ctx.userId);
    const signature = signatureFor(user?.email, user?.name ?? ctx.userName);
    const company = lead.companyId ? await this.repos.companies.find(ctx.orgId, lead.companyId) : null;
    // First name and the company's short name go in first: "Hi Priya," and "Helix", not "Helix Medcomms Ltd".
    const short = { firstName: greetingName(lead.name), company: shortCompanyName(company?.name ?? lead.company) };
    let subject = "";
    let body = `Hi ${short.firstName ?? "there"},\n\n`;
    let templateName: string | null = null;
    let followsOn: FollowsOn | null = null;
    if (templateId) {
      const t = await this.repos.templates.find(ctx.orgId, templateId);
      if (!t) return { ok: false, error: "That template is gone." };
      const values = { ...lead, company: company?.name ?? lead.company, industry: lead.industry ?? company?.industry ?? null };
      const me = { name: signature?.fullName ?? ctx.userName };
      subject = fillTemplate(prefill(t.subject, short), values, me).text;
      body = fillTemplate(prefill(t.body, short), values, me).text;
      templateName = t.name;
      // A follow-up or close template carries on the lead's chain from its last sent email.
      if (t.type !== "initiate") {
        const end = await this.repos.emailDrafts.chainEnd(ctx.orgId, leadId);
        if (!end) return { ok: false, error: "Send this lead a first email before a follow-up or a close." };
        if (end.hasNext) return { ok: false, error: "An email after this lead's last one is already written. Send or discard it first." };
        if (end.type === "close") return { ok: false, error: "This lead's emails were closed. Start again with an initiate email." };
        followsOn = { id: end.id, step: end.step, type: t.type === "close" ? "close" : "follow-up" };
      }
    }
    // The author's signature goes in from the start, so the draft reads as it will be sent.
    if (signature) body = withSignature(body, signature);
    // Like an email logged in the app: a reminder to follow up once it is sent, if the author has them on. Never after a close.
    const mine = await this.repos.users.getSettings(ctx.userId);
    const followUpIf = mine.followUpAuto && followsOn?.type !== "close" ? ("always" as const) : null;
    const id = await this.repos.emailDrafts.create(ctx.orgId, { leadId, templateId: templateId || null, templateName, subject, body, createdBy: ctx.userId, followsOn, followUpIf });
    if (!id) return { ok: false, error: "That lead wasn't found." };
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "email_draft.create", targetType: "lead", targetId: leadId, meta: { draftId: id, template: templateName } });
    return { ok: true, id };
  }

  async update(ctx: Ctx, id: string, raw: { subject?: unknown; body?: unknown }): Promise<DraftResult> {
    const c = cleanDraft(raw);
    if (!c.ok) return c;
    const d = await this.repos.emailDrafts.find(ctx.orgId, id);
    if (!d) return { ok: false, error: "That draft is gone." };
    if (!this.canChange(ctx, d)) return { ok: false, error: "Only the person who wrote it, or an owner or admin, can change it." };
    if (!(await this.repos.emailDrafts.update(ctx.orgId, id, c.value))) return { ok: false, error: "That draft was already sent or deleted." };
    return { ok: true, id };
  }

  /** Discarding deletes the draft. Only open drafts can be discarded; sent ones stay as a record. */
  async discard(ctx: Ctx, id: string): Promise<boolean> {
    const d = await this.repos.emailDrafts.find(ctx.orgId, id);
    if (!d || d.status !== "draft" || !this.canChange(ctx, d)) return false;
    if (!(await this.repos.emailDrafts.delete(ctx.orgId, id))) return false;
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "email_draft.discard", targetType: "lead", targetId: d.leadId, meta: { draftId: id, subject: d.subject } });
    return true;
  }

  /** The agent's view: open drafts (or another status), each ready to send as written with its author's signature. */
  async forAgent(ctx: Ctx, filter: { leadId?: string | null; status?: EmailDraftStatus | null; limit?: number }) {
    const limit = Math.min(50, Math.max(1, Math.floor(filter.limit ?? 20)));
    const rows = await this.repos.emailDrafts.list(ctx.orgId, { leadId: filter.leadId ?? null, status: filter.status === undefined ? "draft" : filter.status, limit });
    return {
      drafts: rows.map((d) => this.agentView(d)),
      count: rows.length,
      howToUse:
        "Each draft was written by a person in the app; its body already ends with the author's signature. Send it exactly as given: `emailHtml` as an HTML email (it ends with the HTML signature and company logo) when you can, otherwise `email` as plain text (body and signature, never signed twice) to lead.email with `subject`; do not rewrite it. Only send drafts where ready is true; `problems` says why one isn't. After sending, call mark_email_draft_sent with its id.",
    };
  }

  async oneForAgent(ctx: Ctx, id: string) {
    const d = await this.repos.emailDrafts.find(ctx.orgId, id);
    return d ? this.agentView(d) : null;
  }

  async markSent(ctx: Ctx, id: string): Promise<{ ok: true } | { ok: false; error: string }> {
    const d = await this.repos.emailDrafts.find(ctx.orgId, id);
    if (!d) return { ok: false, error: "That draft wasn't found." };
    if (d.status !== "draft") return { ok: false, error: `That draft is already ${d.status}.` };
    // The same as marking it sent in the app: its follow-up reminder is set, the lead is marked contacted, and for a
    // follow-up the email before it points at it and the thread's initiate takes the next follow-up time.
    const sent = await this.repos.emails.markSent(ctx.orgId, id, null, { onlyDraft: true });
    if (sent.length === 0) return { ok: false, error: "That draft was already sent or deleted." };
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "email_draft.sent", targetType: "lead", targetId: d.leadId, meta: { draftId: id, subject: d.subject } });
    return { ok: true };
  }

  /** The signature a draft goes out with: its author's. */
  signatureOf(d: Pick<EmailDraftRecord, "authorEmail" | "authorName">) {
    return signatureFor(d.authorEmail, d.authorName);
  }

  private agentView(d: EmailDraftRecord) {
    const signature = this.signatureOf(d);
    const problems: string[] = [];
    if (d.status !== "draft") problems.push(`This draft is ${d.status}.`);
    if (!signature) problems.push(NO_SIGNATURE(d.authorName ?? d.authorEmail ?? "the draft's author"));
    if (!d.subject.trim()) problems.push("The subject is empty.");
    if (!d.body.trim()) problems.push("The text is empty.");
    const left = unfilled(`${d.subject}\n${d.body}`);
    if (left.length) problems.push(`Fill in ${left.join(", ")} first.`);
    return {
      id: d.id,
      type: d.type,
      followsOn: d.followsOn,
      status: d.status,
      ready: problems.length === 0,
      problems,
      lead: { id: d.leadId, email: d.leadEmail, name: d.leadName },
      company: d.companyId || d.companyName ? { id: d.companyId, name: d.companyName } : null,
      template: d.templateId || d.templateName ? { id: d.templateId, name: d.templateName } : null,
      author: { id: d.createdBy, name: d.authorName, email: d.authorEmail },
      subject: d.subject,
      body: d.body,
      signature: signature ? { ...signatureOut(signature)!, html: signatureHtml(signature) } : null,
      /** The whole email to send: the body, then the signature. */
      email: signature ? withSignature(d.body, signature) : null,
      /** The same email as HTML, ending with the HTML signature with the company logo. Prefer it when you can send HTML. */
      emailHtml: signature ? emailHtml(withSignature(d.body, signature), signature) : null,
      createdAt: iso(d.createdAt),
      sentAt: iso(d.sentAt),
    };
  }

  private canChange(ctx: Ctx, d: EmailDraftRecord): boolean {
    return d.createdBy === ctx.userId || isManager(ctx);
  }
}
