import "server-only";
import type { Repositories } from "@/server/repositories";
import type { EmailDetailRecord, EmailListRow, EmailStatus, FollowableRecord, FollowUpRule } from "@/server/repositories/contracts/email";
import { isEmail } from "@/lib/format";
import { pointsForEmail } from "@/lib/game";
import { newId, randomToken } from "@/lib/ids";
import { hashToken } from "@/server/crypto/link-token";
import { leadState, lockMessage } from "@/lib/leads";
import { MAX_NOTES, subjectOf } from "@/lib/notes";
import { MAX_DRAFT_BODY, MAX_DRAFT_SUBJECT } from "@/lib/email-drafts";
import { isTeamAdmin, type Ctx } from "./base";
import { ShareService } from "./share.service";
import { logError } from "@/lib/log";

/** `closing` makes a follow-up the close: the chain's last email, with no reminder after it. */
/** Subject and body are optional: left empty, the email was written and sent outside the app. */
export type TrackInput = {
  leadId: string | null;
  recipient: string;
  notes: string;
  followUpOf: string | null;
  closing?: boolean;
  subject?: string;
  body?: string;
};

export type TrackResult =
  | { ok: true; id: string; followUpOf: string | null }
  | { ok: false; openId: string }
  | { ok: false; errors?: { recipient?: string; notes?: string; subject?: string; body?: string }; message?: string };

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
  leadEmails: number;
};

export type Results = {
  totals: ResultsTotals;
  rows: EmailListRow[];
  trend: { sent: string[]; leadEmails: string[] };
};

export type EmailDetail = EmailDetailRecord & { readOnly: boolean; points: number };

export type Teammate = { id: string; name: string; role: "admin" | "user" };

const DAY = 86_400_000;
/** How far ahead an email can be scheduled. */
const MAX_SCHEDULE_DAYS = 365;

export type ScheduleResult = { ok: true; scheduledTime: Date | null } | { ok: false; error: string };

/** An ISO 8601 date and time with its offset (or Z), later than now and within a year. */
export function parseSchedule(raw: unknown, now = new Date()): Date | string {
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/i.test(raw.trim())) {
    return "The time must be an ISO date and time with its time zone, like 2026-12-31T09:30:00Z.";
  }
  const when = new Date(raw.trim());
  if (Number.isNaN(when.getTime())) return "That date and time isn't valid.";
  if (when.getTime() <= now.getTime()) return "Pick a time later than now.";
  if (when.getTime() > now.getTime() + MAX_SCHEDULE_DAYS * DAY) return `Pick a time within ${MAX_SCHEDULE_DAYS} days.`;
  return when;
}

const ownerScope = (ctx: Ctx) => (isTeamAdmin(ctx) ? null : ctx.userId);

export class EmailService {
  constructor(private readonly repos: Repositories) {}

  async track(ctx: Ctx, input: TrackInput): Promise<TrackResult> {
    const recipient = input.recipient.trim().toLowerCase();
    const notes = input.notes.trim();
    const subject = (input.subject ?? "").replace(/\0/g, "").trim();
    const body = (input.body ?? "").replace(/\0/g, "").replace(/\r\n/g, "\n").trim();
    const leadId = input.leadId || null;

    const errors: { recipient?: string; notes?: string; subject?: string; body?: string } = {};
    if (!leadId) {
      if (!recipient) errors.recipient = "Required";
      else if (!isEmail(recipient)) errors.recipient = "That email address doesn't look right. It should look like priya@acme.com.";
    }
    if (notes.length > MAX_NOTES) errors.notes = `Keep notes under ${MAX_NOTES.toLocaleString("en")} characters.`;
    if (subject.includes("\n")) errors.subject = "The subject is one line.";
    else if (subject.length > MAX_DRAFT_SUBJECT) errors.subject = `Keep the subject under ${MAX_DRAFT_SUBJECT} characters.`;
    if (body.length > MAX_DRAFT_BODY) errors.body = `Keep the text under ${MAX_DRAFT_BODY.toLocaleString("en")} characters.`;
    if (errors.recipient || errors.notes || errors.subject || errors.body) return { ok: false, errors };

    const mine = await this.repos.users.getSettings(ctx.userId);
    const followUpIf: FollowUpRule | null = mine.followUpAuto ? "always" : null;
    const common = {
      id: newId(),
      // Only the hash is stored: the token is never shown or needed again.
      token: hashToken(randomToken(22)),
      ownerId: ctx.userId,
      recipient,
      label: subject || subjectOf(notes) || null,
      notes: notes || null,
      subject,
      body,
      followUpIf,
    };

    if (input.followUpOf) {
      const parentId = input.followUpOf;
      const next = input.closing ? { ...common, parentId, type: "close" as const, followUpIf: null } : { ...common, parentId };
      if (await this.repos.emails.createFollowUp(ctx.orgId, next)) return { ok: true, id: common.id, followUpOf: parentId };
      const parent = await this.repos.emails.findOwnParent(ctx.orgId, ctx.userId, parentId);
      if (!parent) return { ok: false, message: "Only the person who sent the first email can follow it up." };
      if (parent.type === "close") return { ok: false, message: "That email closed the thread, so nothing follows on from it." };
      if (!parent.sentAt) return { ok: false, message: "Mark the first email as sent, then write the follow-up." };
      if (parent.recipient.toLowerCase() !== recipient) return { ok: false, message: "A follow-up goes to the same person as the first email." };
      return { ok: false, message: "This email already has a follow-up. Open it from the email's page." };
    }

    if (await this.repos.emails.create(ctx.orgId, { ...common, leadId })) return { ok: true, id: common.id, followUpOf: null };

    const lead = await this.repos.emails.leadLock(ctx.orgId, { leadId, recipient });
    if (!lead) return { ok: false, message: "That lead is no longer in the list. Pick another, or type an address." };
    if (lead.heldBy === ctx.userId && !lead.contactedAt && lead.emailId) return { ok: false, openId: lead.emailId };
    const state = leadState(lead);
    if (state === "contacted") return { ok: false, message: lockMessage(state, lead.heldByName, lead.contactedAt) };
    if (state === "held") return { ok: false, message: lockMessage(state, lead.heldByName, lead.heldAt) };
    return { ok: false, message: "Couldn't save just now. Please try again." };
  }

  async trackSettings(ctx: Ctx): Promise<{ auto: boolean; days: number }> {
    const mine = await this.repos.users.getSettings(ctx.userId);
    return { auto: mine.followUpAuto, days: mine.followUpDays };
  }

  /** Your sent emails to this address that a follow-up can still go after, newest first. */
  async followableTo(ctx: Ctx, address: string): Promise<FollowableRecord[]> {
    const to = address.trim().toLowerCase();
    if (!isEmail(to)) return [];
    return this.repos.emails.followableTo(ctx.orgId, ctx.userId, to);
  }

  async markSent(ctx: Ctx, emailId: string): Promise<boolean> {
    return (await this.repos.emails.markSent(ctx.orgId, emailId, ownerScope(ctx))).length > 0;
  }

  async markNotSent(ctx: Ctx, emailId: string): Promise<boolean> {
    return (await this.repos.emails.markNotSent(ctx.orgId, emailId, ownerScope(ctx))).length > 0;
  }

  /**
   * Sets when an unsent email is to be sent (an ISO date and time, later than now), or clears it with null.
   * A scheduled email has no follow-up reminder until it is marked sent.
   */
  async schedule(ctx: Ctx, emailId: string, raw: unknown): Promise<ScheduleResult> {
    let when: Date | null = null;
    if (raw !== null && raw !== undefined && raw !== "") {
      const parsed = parseSchedule(raw);
      if (typeof parsed === "string") return { ok: false, error: parsed };
      when = parsed;
    }
    if (!(await this.repos.emails.schedule(ctx.orgId, emailId, ownerScope(ctx), when))) {
      return { ok: false, error: "Only an unsent email of yours can be scheduled. Once it is sent, it stays sent." };
    }
    return { ok: true, scheduledTime: when };
  }

  async markReplied(ctx: Ctx, emailId: string): Promise<boolean> {
    const r = await this.repos.emails.markReplied(ctx.orgId, emailId, ownerScope(ctx), new Date());
    if (!r) return false;
    await this.repos.leads.markReplied(ctx.orgId, r.recipient, ctx.userId);
    return true;
  }

  async clearReplied(ctx: Ctx, emailId: string): Promise<boolean> {
    return this.repos.emails.clearReplied(ctx.orgId, emailId, ownerScope(ctx));
  }

  async delete(ctx: Ctx, emailId: string): Promise<boolean> {
    const gone = await this.repos.emails.delete(ctx.orgId, emailId, ownerScope(ctx));
    if (gone) {
      await this.repos.audit
        .record({ orgId: ctx.orgId, actorId: ctx.userId, action: "email.delete", targetType: "email", targetId: emailId })
        .catch((err) => logError("[oxyn] could not log delete", err));
    }
    return gone;
  }

  async detail(ctx: Ctx, emailId: string): Promise<EmailDetail | null> {
    const found = await this.repos.emails.detail(ctx.orgId, emailId);
    if (!found) return null;
    const points = pointsForEmail(found.email.status, found.email.forLead);
    if (found.email.ownerId === ctx.userId || isTeamAdmin(ctx)) return { ...found, readOnly: false, points };
    if (await new ShareService(this.repos).isSharedWithMe(ctx, "email", emailId)) {
      return { ...found, email: { ...found.email, notes: null, token: "", shareToken: null }, readOnly: true, points };
    }
    return null;
  }

  async teammates(ctx: Ctx): Promise<Teammate[]> {
    if (!isTeamAdmin(ctx)) return [];
    const list = await this.repos.members.listActive(ctx.orgId);
    return list.map((m) => ({ id: m.userId, name: m.name, role: m.role === "member" ? "user" : "admin" }));
  }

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
