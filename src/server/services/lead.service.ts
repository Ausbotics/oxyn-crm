import "server-only";
import type { Repositories } from "@/server/repositories";
import type { LeadChoices, LeadCounts } from "@/server/repositories/contracts/lead";
import type { MemberRecord } from "@/server/repositories/contracts/core";
import { LEAD_NOTICE, LEADS_PAGE_SIZE, MAX_IMPORT_ROWS, type LeadFilters, type LeadInput, type LeadRecord, type LeadRow, type LeadStage } from "@/lib/leads";
import { readCloseOn, readDealValue, type Pipeline } from "@/lib/deals";
import { startOfMonthIn } from "@/lib/org-time";
import { isManager, type Ctx } from "./base";
import { NotificationService } from "./notification.service";

/** Thrown when someone tries a lead action they are not allowed to do. `message` is plain words for the screen. */
export class LeadDenied extends Error {
  constructor(message: string = LEAD_NOTICE.notAllowed) {
    super(message);
    this.name = "LeadDenied";
  }
}

const MAX_EXPORT_ROWS = 50_000;
const MAX_NOTE_LINE = 1_000;
// The Edit form keeps notes to 2,000 characters, so a note added here must fit that too (or the next edit would cut it).
const MAX_NOTES_TOTAL = 2_000;
const CHOICE_LIMIT = 200;
const HELD_SHOWN = 10;
const FORMER = "A former teammate";

/** Monday 00:00 (UTC) of this week. */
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
  /** Active people of this organization, for the "Teammate" and "Added by" filters. */
  people: { id: string; name: string }[];
  isAdmin: boolean;
};

/**
 * The shared lead list of one organization. Anyone in the organization can see, add, edit and import leads;
 * owners and admins can also unlock, delete, delete in bulk and download the list.
 * Every call works only inside `ctx.orgId`.
 */
export class LeadService {
  constructor(private readonly repos: Repositories) {}

  isAdmin(ctx: Ctx): boolean {
    return isManager(ctx);
  }

  /** Checks against the stored membership too, so a role changed a moment ago counts. */
  private async requireAdmin(ctx: Ctx): Promise<void> {
    if (!this.isAdmin(ctx)) throw new LeadDenied();
    const m = await this.repos.members.find(ctx.orgId, ctx.userId);
    if (!m || !m.active || (m.role !== "owner" && m.role !== "admin")) throw new LeadDenied();
  }

  private names(people: MemberRecord[], me: string) {
    const byId = new Map(people.map((p) => [p.userId, p.name]));
    return (id: string | null) => (id ? (id === me ? "You" : (byId.get(id) ?? FORMER)) : null);
  }

  /** Everything the Leads page shows, in one call. */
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
      people: people.map((p) => ({ id: p.userId, name: p.name })),
      isAdmin: this.isAdmin(ctx),
    };
  }

  /** Anyone in the organization can add a lead. The same address can't be in this organization's list twice. */
  async add(ctx: Ctx, input: LeadInput): Promise<"saved" | "taken"> {
    const res = await this.repos.leads.create(ctx.orgId, ctx.userId, input);
    return res.result;
  }

  /** Anyone can edit the details. The email itself only changes while the lead is open. */
  async update(ctx: Ctx, leadId: string, input: LeadInput) {
    return this.repos.leads.update(ctx.orgId, leadId, input);
  }

  /**
   * Anyone in the organization can lock an open lead for themselves, without logging an email. It is held
   * the same way an email hold is (and frees on the same timer, or when someone unlocks it). False when it
   * is already held, contacted or missing.
   */
  async lock(ctx: Ctx, leadId: string): Promise<boolean> {
    const ok = await this.repos.leads.hold(ctx.orgId, leadId, ctx.userId);
    if (ok) {
      await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "lead.lock", targetType: "lead", targetId: leadId });
    }
    return ok;
  }

  /**
   * Moves a contacted lead to a stage (replied, interested, meeting, won, lost), or clears it with null.
   * The person who contacted the lead, or an owner or admin, can do it. Only after the first email was sent.
   */
  async setStage(ctx: Ctx, leadId: string, stage: LeadStage | null): Promise<"saved" | "missing" | "denied" | "not_contacted"> {
    const lead = await this.repos.leads.find(ctx.orgId, leadId);
    if (!lead) return "missing";
    if (lead.heldBy !== ctx.userId && !isManager(ctx)) return "denied";
    if (lead.state !== "contacted" && !lead.stage) return "not_contacted";
    if (lead.stage === stage) return "saved";
    if (!(await this.repos.leads.setStage(ctx.orgId, leadId, stage))) return "missing";
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "lead.stage", targetType: "lead", targetId: leadId, meta: { from: lead.stage, to: stage } });
    return "saved";
  }

  /**
   * What a contacted lead is worth and when it should close. Same people as setStage: whoever contacted it, or an
   * owner or admin. `value` and `closeOn` may be empty to clear them.
   */
  async setDeal(ctx: Ctx, leadId: string, input: { value?: unknown; closeOn?: unknown }): Promise<"saved" | "missing" | "denied" | "not_contacted" | "bad_value" | "bad_date"> {
    const value = readDealValue(input.value);
    if (value === undefined) return "bad_value";
    const closeOn = readCloseOn(input.closeOn);
    if (closeOn === undefined) return "bad_date";
    const lead = await this.repos.leads.find(ctx.orgId, leadId);
    if (!lead) return "missing";
    if (lead.heldBy !== ctx.userId && !isManager(ctx)) return "denied";
    if (lead.state !== "contacted") return "not_contacted";
    if (!(await this.repos.leads.setDeal(ctx.orgId, leadId, { value, closeOn }))) return "missing";
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "lead.deal", targetType: "lead", targetId: leadId, meta: { value, closeOn } });
    return "saved";
  }

  /** Leads at each stage with what they are worth, and what was won this month (the organization's own month). */
  async pipeline(ctx: Pick<Ctx, "orgId">, now: Date = new Date()): Promise<Pipeline> {
    const org = await this.repos.organizations.findById(ctx.orgId);
    return this.repos.leads.pipeline(ctx.orgId, new Date(startOfMonthIn(now.getTime(), org?.timezone ?? "UTC")));
  }

  /** Anyone in the organization can add a line to a lead's notes. It is stamped with the date and who wrote it. */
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

  /** Adds the rows from a CSV file. Addresses already in this organization's list are skipped. */
  async importRows(ctx: Ctx, inputs: LeadInput[], info: { fileName: string; skipped: number }): Promise<{ added: number; duplicates: number }> {
    // The action already limits the file; this keeps any other caller inside the same limit.
    if (inputs.length > MAX_IMPORT_ROWS) throw new Error("Too many leads in one import.");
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

  /** Owner or admin, and only while the lead is open (nobody is emailing it, nobody has contacted it). */
  async remove(ctx: Ctx, leadId: string): Promise<boolean> {
    await this.requireAdmin(ctx);
    const gone = await this.repos.leads.deleteOpen(ctx.orgId, leadId);
    if (gone) {
      await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "lead.delete", targetType: "lead", targetId: leadId, meta: { email: gone.email } });
    }
    return Boolean(gone);
  }

  /** Owner or admin: deletes every lead matching the filters (all of them when there are none). Logged emails stay. */
  async removeMatching(ctx: Ctx, filters: LeadFilters): Promise<number> {
    await this.requireAdmin(ctx);
    const n = await this.repos.leads.deleteMatching(ctx.orgId, filters, ctx.userId);
    const { page: _page, ...shown } = filters;
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "lead.bulk_delete", targetType: "lead", meta: { deleted: n, filters: shown } });
    return n;
  }

  /**
   * Owner or admin: makes a held or contacted lead open again. The old email stays in its owner's results.
   * The person who held it gets a notice (unless they unlocked it themselves).
   */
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

  /** Owner or admin: the matching leads as rows for a spreadsheet file (this organization only). */
  async exportRows(ctx: Ctx, filters: LeadFilters): Promise<{ lead: LeadRecord; heldByName: string | null }[]> {
    await this.requireAdmin(ctx);
    const [rows, people] = await Promise.all([this.repos.leads.exportRows(ctx.orgId, filters, ctx.userId, MAX_EXPORT_ROWS), this.repos.members.list(ctx.orgId)]);
    const byId = new Map(people.map((p) => [p.userId, p.name]));
    return rows.map((lead) => ({ lead, heldByName: lead.heldBy ? (byId.get(lead.heldBy) ?? FORMER) : null }));
  }
}
