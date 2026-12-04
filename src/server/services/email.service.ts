import "server-only";
import type { Repositories } from "@/server/repositories";
import type { EmailDetailRecord, EmailListRow, EmailStatus, FollowUpRule, LastSentRecord } from "@/server/repositories/contracts/email";
import { isEmail } from "@/lib/format";
import { pointsForEmail } from "@/lib/game";
import { newId, randomToken } from "@/lib/ids";
import { leadState, lockMessage } from "@/lib/leads";
import { MAX_NOTES, subjectOf } from "@/lib/notes";
import { isTeamAdmin, type Ctx } from "./base";
import { ShareService } from "./share.service";

/**
 * Logged emails (sent from the person's own Gmail, noted down here): saving, marking sent, deleting and the results lists.
 *
 * Who may do what (checked here, not only in the pages):
 *  - everyone works inside their current organization only (ctx.orgId), always;
 *  - a member sees and changes only their own emails;
 *  - an owner or admin may see and change any email of the same organization.
 * Follow-ups (writing the next email of a chain) are only ever for the person who sent the email.
 */

export type TrackInput = { leadId: string | null; recipient: string; notes: string; followUpOf: string | null };

export type TrackResult =
  | { ok: true; id: string; followUpOf: string | null }
  /** Their own unsent email for this lead already exists: open it instead of making a second one. */
  | { ok: false; openId: string }
  | { ok: false; errors?: { recipient?: string; notes?: string }; message?: string };

export type ResultsFilter = "all" | "sent" | "draft";

const FILTER_STATUSES: Record<ResultsFilter, EmailStatus[] | undefined> = {
  all: undefined,
  sent: ["sent"],
  draft: ["draft"],
};

export type ResultsTotals = {
  total: number;
  drafts: number;
  sent: number;
  /** Sent emails that were for a lead from the lead list (leads contacted). */
  leadEmails: number;
};

export type Results = {
  totals: ResultsTotals;
  rows: EmailListRow[];
  /** The last 30 days: when each email was sent, and when the ones for a lead were sent. */
  trend: { sent: string[]; leadEmails: string[] };
};

/** One email's page: everything stored, whether this person may only read it, and the points it earned. */
export type EmailDetail = EmailDetailRecord & { readOnly: boolean; points: number };

/** Someone whose results an admin can switch to. `role` is "admin" for owners and admins. */
export type Teammate = { id: string; name: string; role: "admin" | "user" };

const DAY = 86_400_000;

/** null = any email in the organization (admins); else only this person's own. */
const ownerScope = (ctx: Ctx) => (isTeamAdmin(ctx) ? null : ctx.userId);

export class EmailService {
  constructor(private readonly repos: Repositories) {}

  /* ---------- Saving ---------- */

  /**
   * Saves a newly logged email (or the next one of a chain). The notes are stored exactly as written.
   * When it's for a lead of this organization, the lead is claimed in the same single statement, so two
   * people can never both email the same lead.
   */
  async track(ctx: Ctx, input: TrackInput): Promise<TrackResult> {
    const recipient = input.recipient.trim().toLowerCase();
    const notes = input.notes.trim();
    const leadId = input.leadId || null;

    const errors: { recipient?: string; notes?: string } = {};
    if (!leadId) {
      if (!recipient) errors.recipient = "Required";
      else if (!isEmail(recipient)) errors.recipient = "That email address doesn't look right. It should look like priya@acme.com.";
    }
    if (notes.length > MAX_NOTES) errors.notes = `Keep notes under ${MAX_NOTES.toLocaleString("en")} characters.`;
    if (errors.recipient || errors.notes) return { ok: false, errors };

    // With automatic reminders on, the email is marked "remind me after it's sent" (markSent sets the date).
    const mine = await this.repos.users.getSettings(ctx.userId);
    const followUpIf: FollowUpRule | null = mine.followUpAuto ? "always" : null;
    const common = {
      id: newId(),
      token: randomToken(22),
      ownerId: ctx.userId,
      recipient,
      label: subjectOf(notes) || null,
      notes: notes || null,
      followUpIf,
    };

    if (input.followUpOf) {
      const parentId = input.followUpOf;
      if (await this.repos.emails.createFollowUp(ctx.orgId, { ...common, parentId })) return { ok: true, id: common.id, followUpOf: parentId };
      // Nothing was saved. Say which reason it was.
      const parent = await this.repos.emails.findOwnParent(ctx.orgId, ctx.userId, parentId);
      if (!parent) return { ok: false, message: "Only the person who sent the first email can follow it up." };
      if (!parent.sentAt) return { ok: false, message: "Mark the first email as sent, then write the follow-up." };
      if (parent.recipient.toLowerCase() !== recipient) return { ok: false, message: "A follow-up goes to the same person as the first email." };
      return { ok: false, message: "This email already has a follow-up. Open it from the email's page." };
    }

    if (await this.repos.emails.create(ctx.orgId, { ...common, leadId })) return { ok: true, id: common.id, followUpOf: null };

    // Nothing was saved, so the lead is the reason. Find out who has it.
    const lead = await this.repos.emails.leadLock(ctx.orgId, { leadId, recipient });
    if (!lead) return { ok: false, message: "That lead is no longer in the list. Pick another, or type an address." };
    if (lead.heldBy === ctx.userId && !lead.contactedAt && lead.emailId) return { ok: false, openId: lead.emailId };
    const state = leadState(lead);
    if (state === "contacted") return { ok: false, message: lockMessage(state, lead.heldByName, lead.contactedAt) };
    if (state === "held") return { ok: false, message: lockMessage(state, lead.heldByName, lead.heldAt) };
    return { ok: false, message: "Couldn't save just now. Please try again." };
  }

  /** What the "Log an email" pop-up needs from this person's settings. */
  async trackSettings(ctx: Ctx): Promise<{ auto: boolean; days: number }> {
    const mine = await this.repos.users.getSettings(ctx.userId);
    return { auto: mine.followUpAuto, days: mine.followUpDays };
  }

  /** The newest sent email of this person's (in this organization) to this address with no follow-up yet. */
  async lastSentTo(ctx: Ctx, address: string): Promise<LastSentRecord | null> {
    const to = address.trim().toLowerCase();
    if (!isEmail(to)) return null;
    return this.repos.emails.lastSentTo(ctx.orgId, ctx.userId, to);
  }

  /* ---------- Changing ---------- */

  /** True when it changed (false: not found in this organization, or not yours). */
  async markSent(ctx: Ctx, emailId: string): Promise<boolean> {
    return (await this.repos.emails.markSent(ctx.orgId, emailId, ownerScope(ctx))).length > 0;
  }

  async markNotSent(ctx: Ctx, emailId: string): Promise<boolean> {
    return (await this.repos.emails.markNotSent(ctx.orgId, emailId, ownerScope(ctx))).length > 0;
  }

  /**
   * "They replied": marks a sent email as answered and ends the follow-up reminders of its chain. The lead with this
   * address (in this organization) moves to the "Replied" stage unless it already has a stage. The app never reads
   * Gmail, so this is something the sender (or an admin) says. True when it changed.
   */
  async markReplied(ctx: Ctx, emailId: string): Promise<boolean> {
    const r = await this.repos.emails.markReplied(ctx.orgId, emailId, ownerScope(ctx), new Date());
    if (!r) return false;
    await this.repos.leads.markReplied(ctx.orgId, r.recipient);
    return true;
  }

  /** Takes "they replied" off again (reminders that it ended stay ended; the lead's stage stays as it is). */
  async clearReplied(ctx: Ctx, emailId: string): Promise<boolean> {
    return this.repos.emails.clearReplied(ctx.orgId, emailId, ownerScope(ctx));
  }

  async delete(ctx: Ctx, emailId: string): Promise<boolean> {
    const gone = await this.repos.emails.delete(ctx.orgId, emailId, ownerScope(ctx));
    if (gone) {
      await this.repos.audit
        .record({ orgId: ctx.orgId, actorId: ctx.userId, action: "email.delete", targetType: "email", targetId: emailId })
        .catch((err) => console.error("[openrate] could not log delete", err));
    }
    return gone;
  }

  /* ---------- Reading ---------- */

  /**
   * One email's page, or null when it isn't in this organization or isn't this person's to see.
   * The sender and the organization's admins get the full page. A member a teammate shared the email
   * with gets it read-only (`readOnly: true`: no buttons, no notes). The email must be in this organization.
   */
  async detail(ctx: Ctx, emailId: string): Promise<EmailDetail | null> {
    const found = await this.repos.emails.detail(ctx.orgId, emailId);
    if (!found) return null;
    const points = pointsForEmail(found.email.status, found.email.forLead);
    if (found.email.ownerId === ctx.userId || isTeamAdmin(ctx)) return { ...found, readOnly: false, points };
    if (await new ShareService(this.repos).isSharedWithMe(ctx, "email", emailId)) {
      // Private notes, the link token and the public share link are never given to someone the email was shared with.
      return { ...found, email: { ...found.email, notes: null, token: "", shareToken: null }, readOnly: true, points };
    }
    return null;
  }

  /** The people an admin can switch to on Home: active members of this organization only. Empty for members. */
  async teammates(ctx: Ctx): Promise<Teammate[]> {
    if (!isTeamAdmin(ctx)) return [];
    const list = await this.repos.members.listActive(ctx.orgId);
    return list.map((m) => ({ id: m.userId, name: m.name, role: m.role === "member" ? "user" : "admin" }));
  }

  /**
   * One person's totals, their last 30 days and their emails. Someone else's only for an admin, and only
   * when that person is a member of this organization (else null).
   */
  async results(ctx: Ctx, ownerId: string, filter: ResultsFilter, search: string, limit: number): Promise<Results | null> {
    if (ownerId !== ctx.userId) {
      if (!isTeamAdmin(ctx)) return null;
      if (!(await this.repos.members.find(ctx.orgId, ownerId))) return null;
    }
    const monthAgo = new Date(Date.now() - 30 * DAY);
    const [counts, recent, rows] = await Promise.all([
      this.repos.emails.totals(ctx.orgId, ownerId),
      this.repos.emails.sentSince(ctx.orgId, ownerId, monthAgo),
      this.repos.emails.list(ctx.orgId, ownerId, { statuses: FILTER_STATUSES[filter], search, limit }),
    ]);

    const totals: ResultsTotals = {
      total: counts.drafts + counts.sent,
      drafts: counts.drafts,
      sent: counts.sent,
      leadEmails: counts.leadEmails,
    };
    const trend = {
      sent: recent.map((r) => r.sentAt.toISOString()),
      leadEmails: recent.filter((r) => r.forLead).map((r) => r.sentAt.toISOString()),
    };
    return { totals, rows, trend };
  }
}
