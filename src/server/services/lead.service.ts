import "server-only";
import type { Repositories } from "@/server/repositories";
import type { LeadChoices, LeadCounts } from "@/server/repositories/contracts/lead";
import type { MemberRecord } from "@/server/repositories/contracts/core";
import { LEAD_NOTICE, LEADS_PAGE_SIZE, MAX_IMPORT_ROWS, type LeadFilters, type LeadInput, type LeadRecord, type LeadRow, type LeadStage } from "@/lib/leads";
import { readCloseOn, readDealValue, type Pipeline } from "@/lib/deals";
import { startOfMonthIn } from "@/lib/org-time";
import { isManager, type Ctx } from "./base";
import { NotificationService } from "./notification.service";
import { PlanLimitError, PlanService } from "@/server/plans/plan.service";

export class LeadDenied extends Error {
  constructor(message: string = LEAD_NOTICE.notAllowed) {
    super(message);
    this.name = "LeadDenied";
  }
}

const MAX_EXPORT_ROWS = 50_000;
const MAX_NOTE_LINE = 1_000;
const MAX_NOTES_TOTAL = 2_000;
const CHOICE_LIMIT = 200;
const HELD_SHOWN = 10;
const FORMER = "A former teammate";

function weekStart(now = new Date()): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d;
}

export type LeadsPageData = {
  rows: LeadRow[];
  matching: number;
  counts: LeadCounts;
  myHeld: LeadRecord[];
  choices: LeadChoices;
  people: { id: string; name: string; role: string }[];
  isAdmin: boolean;
};

export class LeadService {
  constructor(private readonly repos: Repositories) {}

  isAdmin(ctx: Ctx): boolean {
    return isManager(ctx);
  }

  private async requireAdmin(ctx: Ctx): Promise<void> {
    if (!this.isAdmin(ctx)) throw new LeadDenied();
    const m = await this.repos.members.find(ctx.orgId, ctx.userId);
    if (!m || !m.active || (m.role !== "owner" && m.role !== "admin")) throw new LeadDenied();
  }

  private names(people: MemberRecord[], me: string) {
    const byId = new Map(people.map((p) => [p.userId, p.name]));
    return (id: string | null) => (id ? (id === me ? "You" : (byId.get(id) ?? FORMER)) : null);
  }

  async page(ctx: Ctx, filters: LeadFilters): Promise<LeadsPageData> {
    const r = this.repos.leads;
    const [items, matching, counts, myHeld, choices, people] = await Promise.all([
      r.list(ctx.orgId, filters, ctx.userId, { limit: LEADS_PAGE_SIZE, offset: (filters.page - 1) * LEADS_PAGE_SIZE }),
      r.count(ctx.orgId, filters, ctx.userId),
      r.counts(ctx.orgId, ctx.userId, weekStart()),
      r.heldBy(ctx.orgId, ctx.userId, HELD_SHOWN),
      r.choices(ctx.orgId, CHOICE_LIMIT),
      this.repos.members.listActive(ctx.orgId),
    ]);
    const nameOf = this.names(people, ctx.userId);
    const rows: LeadRow[] = items.map((l) => ({ ...l, heldByName: nameOf(l.heldBy), addedByName: nameOf(l.addedBy) }));
    return {
      rows,
      matching,
      counts,
      myHeld,
      choices,
      people: people.map((p) => ({ id: p.userId, name: p.name, role: p.role })),
      isAdmin: this.isAdmin(ctx),
    };
  }

  /** Throws PlanLimitError when the Free plan's lead list is full. */
  async add(ctx: Ctx, input: LeadInput): Promise<"saved" | "taken"> {
    return (await this.create(ctx, input)).result;
  }

  /** Like add, but also gives back the new lead's id. Throws PlanLimitError when the lead list is full. */
  async create(ctx: Ctx, input: LeadInput): Promise<{ result: "saved"; id: string } | { result: "taken" }> {
    const plans = new PlanService(this.repos);
    if ((await plans.leadRoom(ctx.orgId)) === 0) throw new PlanLimitError(PlanService.leadLimitMessage((await plans.of(ctx.orgId)).leadLimit ?? 0));
    return this.repos.leads.create(ctx.orgId, ctx.userId, input);
  }

  find(ctx: Ctx, leadId: string): Promise<LeadRecord | null> {
    return this.repos.leads.find(ctx.orgId, leadId);
  }

  async update(ctx: Ctx, leadId: string, input: LeadInput) {
    return this.repos.leads.update(ctx.orgId, leadId, input);
  }

  async lock(ctx: Ctx, leadId: string): Promise<boolean> {
    const ok = await this.repos.leads.hold(ctx.orgId, leadId, ctx.userId);
    if (ok) {
      await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "lead.lock", targetType: "lead", targetId: leadId });
    }
    return ok;
  }

  /** Verified by a user: outreach then skips the profile rules for this lead. Any member may set or clear it. */
  async setVerified(ctx: Ctx, leadId: string, verified: boolean): Promise<boolean> {
    const ok = await this.repos.leads.setVerified(ctx.orgId, leadId, verified ? ctx.userId : null);
    if (ok) await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: verified ? "lead.verify" : "lead.unverify", targetType: "lead", targetId: leadId });
    return ok;
  }

  async setStage(ctx: Ctx, leadId: string, stage: LeadStage | null): Promise<"saved" | "missing" | "denied" | "not_contacted"> {
    const lead = await this.repos.leads.find(ctx.orgId, leadId);
    if (!lead) return "missing";
    if (lead.heldBy !== ctx.userId && !isManager(ctx)) return "denied";
    if (lead.state !== "contacted" && !lead.stage) return "not_contacted";
    if (lead.stage === stage) return "saved";
    if (!(await this.repos.leads.setStage(ctx.orgId, leadId, stage, { userId: ctx.userId }))) return "missing";
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "lead.stage", targetType: "lead", targetId: leadId, meta: { from: lead.stage, to: stage } });
    return "saved";
  }

  /** Throws PlanLimitError when the plan doesn't include deals. */
  async setDeal(ctx: Ctx, leadId: string, input: { value?: unknown; closeOn?: unknown }): Promise<"saved" | "missing" | "denied" | "not_contacted" | "bad_value" | "bad_date"> {
    await new PlanService(this.repos).require(ctx.orgId, "deals");
    const value = readDealValue(input.value);
    if (value === undefined) return "bad_value";
    const closeOn = readCloseOn(input.closeOn);
    if (closeOn === undefined) return "bad_date";
    const saved = await this.repos.leads.setDeal(ctx.orgId, leadId, { value, closeOn }, isManager(ctx) ? {} : { heldBy: ctx.userId });
    if (!saved) {
      const lead = await this.repos.leads.find(ctx.orgId, leadId);
      if (!lead) return "missing";
      if (lead.heldBy !== ctx.userId && !isManager(ctx)) return "denied";
      if (lead.state !== "contacted") return "not_contacted";
      return "missing";
    }
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "lead.deal", targetType: "lead", targetId: leadId, meta: { value, closeOn } });
    return "saved";
  }

  /** Throws PlanLimitError when the plan doesn't include deals. */
  async pipeline(ctx: Pick<Ctx, "orgId">, now: Date = new Date(), timeZone?: string): Promise<Pipeline> {
    await new PlanService(this.repos).require(ctx.orgId, "deals");
    const tz = timeZone ?? (await this.repos.organizations.findById(ctx.orgId))?.timezone ?? "UTC";
    return this.repos.leads.pipeline(ctx.orgId, new Date(startOfMonthIn(now.getTime(), tz)));
  }

  async addNote(ctx: Ctx, leadId: string, text: string, now: Date = new Date()): Promise<"saved" | "missing" | "empty" | "too_long"> {
    const clean = text.replace(/\s+/g, " ").trim();
    if (!clean) return "empty";
    if (clean.length > MAX_NOTE_LINE) return "too_long";
    const lead = await this.repos.leads.find(ctx.orgId, leadId);
    if (!lead) return "missing";
    const line = `${now.toISOString().slice(0, 10)} · ${ctx.userName}: ${clean}`;
    if ((lead.notes?.length ?? 0) + line.length + 1 > MAX_NOTES_TOTAL) return "too_long";
    return (await this.repos.leads.appendNote(ctx.orgId, leadId, line)) ? "saved" : "missing";
  }

  async importRows(ctx: Ctx, inputs: LeadInput[], info: { fileName: string; skipped: number }): Promise<{ added: number; duplicates: number }> {
    if (inputs.length > MAX_IMPORT_ROWS) throw new Error("Too many leads in one import.");
    await new PlanService(this.repos).require(ctx.orgId, "leadCsv");
    const added = await this.repos.leads.insertMany(ctx.orgId, ctx.userId, inputs);
    const duplicates = inputs.length - added;
    await this.repos.audit.record({
      orgId: ctx.orgId,
      actorId: ctx.userId,
      action: "lead.import",
      targetType: "lead",
      meta: { file: info.fileName.slice(0, 120), added, duplicates, skipped: info.skipped },
    });
    return { added, duplicates };
  }

  async remove(ctx: Ctx, leadId: string): Promise<boolean> {
    await this.requireAdmin(ctx);
    const gone = await this.repos.leads.deleteOpen(ctx.orgId, leadId);
    if (gone) {
      await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "lead.delete", targetType: "lead", targetId: leadId, meta: { email: gone.email } });
    }
    return Boolean(gone);
  }

  async removeMatching(ctx: Ctx, filters: LeadFilters): Promise<number> {
    await this.requireAdmin(ctx);
    const n = await this.repos.leads.deleteMatching(ctx.orgId, filters, ctx.userId);
    const { page: _page, ...shown } = filters;
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "lead.bulk_delete", targetType: "lead", meta: { deleted: n, filters: shown } });
    return n;
  }

  async unlock(ctx: Ctx, leadId: string): Promise<boolean> {
    await this.requireAdmin(ctx);
    const before = await this.repos.leads.unlock(ctx.orgId, leadId);
    if (!before) return false;
    await this.repos.audit.record({
      orgId: ctx.orgId,
      actorId: ctx.userId,
      action: "lead.unlock",
      targetType: "lead",
      targetId: leadId,
      meta: { email: before.email, was: before.state, heldBy: before.heldBy },
    });
    if (before.heldBy && before.heldBy !== ctx.userId) {
      const who = before.name || before.email;
      const notices = new NotificationService(this.repos);
      await notices.notify({
        orgId: ctx.orgId,
        userId: before.heldBy,
        kind: "lead",
        title: `${ctx.userName} unlocked ${who}`,
        body:
          before.state === "contacted"
            ? `${who} is back in the lead list, so anyone on the team can email them. Your email to them stays in your results.`
            : `You were writing to ${who}. They're back in the lead list, so anyone on the team can email them now.`,
        href: `/leads?q=${encodeURIComponent(before.email)}`,
      });
    }
    return true;
  }

  async exportRows(ctx: Ctx, filters: LeadFilters): Promise<{ lead: LeadRecord; heldByName: string | null }[]> {
    await this.requireAdmin(ctx);
    await new PlanService(this.repos).require(ctx.orgId, "leadCsv");
    const [rows, people] = await Promise.all([this.repos.leads.exportRows(ctx.orgId, filters, ctx.userId, MAX_EXPORT_ROWS), this.repos.members.list(ctx.orgId)]);
    const byId = new Map(people.map((p) => [p.userId, p.name]));
    return rows.map((lead) => ({ lead, heldByName: lead.heldBy ? (byId.get(lead.heldBy) ?? FORMER) : null }));
  }
}
