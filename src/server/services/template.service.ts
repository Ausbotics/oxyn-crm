import "server-only";
import type { Repositories } from "@/server/repositories";
import { asNotes, cleanTemplate, fillTemplate, MAX_TEMPLATES, type MergeField, type MergeValues, type TemplateRecord } from "@/lib/templates";
import { isManager, type Ctx } from "./base";

/** A template filled in for one person: ready to paste into Gmail, or to use as the notes of a logged email. */
export type FilledTemplate = { subject: string; body: string; notes: string; missing: MergeField[] };

export type TemplateResult = { ok: true; template: TemplateRecord } | { ok: false; error: string };

/**
 * Saved email wording, shared by the whole organization. Anyone can add a template and use any of them;
 * the person who wrote one, and owners and admins, can change or delete it. Nothing is ever sent from here.
 */
export class TemplateService {
  constructor(private readonly repos: Repositories) {}

  list(ctx: Ctx): Promise<TemplateRecord[]> {
    return this.repos.templates.list(ctx.orgId, MAX_TEMPLATES);
  }

  async create(ctx: Ctx, raw: { name?: unknown; subject?: unknown; body?: unknown }): Promise<TemplateResult> {
    const c = cleanTemplate(raw);
    if (!c.ok) return c;
    if ((await this.repos.templates.count(ctx.orgId)) >= MAX_TEMPLATES) return { ok: false, error: `A team can keep ${MAX_TEMPLATES} templates. Delete one you don't use first.` };
    return { ok: true, template: await this.repos.templates.create(ctx.orgId, ctx.userId, c.value) };
  }

  async update(ctx: Ctx, id: string, raw: { name?: unknown; subject?: unknown; body?: unknown }): Promise<TemplateResult> {
    const c = cleanTemplate(raw);
    if (!c.ok) return c;
    const t = await this.repos.templates.find(ctx.orgId, id);
    if (!t) return { ok: false, error: "That template is gone." };
    if (!this.canChange(ctx, t)) return { ok: false, error: "Only the person who wrote it, or an owner or admin, can change it." };
    if (!(await this.repos.templates.update(ctx.orgId, id, c.value))) return { ok: false, error: "That template is gone." };
    return { ok: true, template: { ...t, ...c.value, updatedAt: new Date() } };
  }

  async remove(ctx: Ctx, id: string): Promise<boolean> {
    const t = await this.repos.templates.find(ctx.orgId, id);
    if (!t || !this.canChange(ctx, t)) return false;
    return this.repos.templates.delete(ctx.orgId, id);
  }

  /** Fills a template in for a lead of this organization (or for whatever details are given). Null when the template or lead isn't there. */
  async fill(ctx: Ctx, templateId: string, who: { leadId?: string | null; details?: MergeValues }): Promise<FilledTemplate | null> {
    const t = await this.repos.templates.find(ctx.orgId, templateId);
    if (!t) return null;
    let values: MergeValues = who.details ?? {};
    if (who.leadId) {
      const lead = await this.repos.leads.find(ctx.orgId, who.leadId);
      if (!lead) return null;
      values = lead;
    }
    const me = { name: ctx.userName };
    const subject = fillTemplate(t.subject, values, me);
    const body = fillTemplate(t.body, values, me);
    return { subject: subject.text, body: body.text, notes: asNotes(subject.text, body.text), missing: [...new Set([...subject.missing, ...body.missing])] };
  }

  private canChange(ctx: Ctx, t: TemplateRecord): boolean {
    return t.createdBy === ctx.userId || isManager(ctx);
  }
}
