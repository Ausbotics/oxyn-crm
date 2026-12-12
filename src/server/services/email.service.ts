import "server-only";
import type { Repositories } from "@/server/repositories";
import type { EmailDetailRecord, EmailListRow, EmailStatus, FollowUpRule, LastSentRecord } from "@/server/repositories/contracts/email";
import { isEmail } from "@/lib/format";
import { pointsForEmail } from "@/lib/game";
import { newId, randomToken } from "@/lib/ids";
import { hashToken } from "@/server/crypto/link-token";
import { leadState, lockMessage } from "@/lib/leads";
import { MAX_NOTES, subjectOf } from "@/lib/notes";
import { isTeamAdmin, type Ctx } from "./base";
import { ShareService } from "./share.service";
import { logError } from "@/lib/log";

export type TrackInput = { leadId: string | null; recipient: string; notes: string; followUpOf: string | null };

export type TrackResult =
  | { ok: true; id: string; followUpOf: string | null }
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

const ownerScope = (ctx: Ctx) => (isTeamAdmin(ctx) ? null : ctx.userId);

export class EmailService {
  constructor(private readonly repos: Repositories) {}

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

    const mine = await this.repos.users.getSettings(ctx.userId);
    const followUpIf: FollowUpRule | null = mine.followUpAuto ? "always" : null;
    const common = {
      id: newId(),
      // Only the hash is stored: the token is never shown or needed again.
      token: hashToken(randomToken(22)),
      ownerId: ctx.userId,
      recipient,
      label: subjectOf(notes) || null,
      notes: notes || null,
      followUpIf,
    };

    if (input.followUpOf) {
      const parentId = input.followUpOf;
      if (await this.repos.emails.createFollowUp(ctx.orgId, { ...common, parentId })) return { ok: true, id: common.id, followUpOf: parentId };
      const parent = await this.repos.emails.findOwnParent(ctx.orgId, ctx.userId, parentId);
      if (!parent) return { ok: false, message: "Only the person who sent the first email can follow it up." };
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

  async lastSentTo(ctx: Ctx, address: string): Promise<LastSentRecord | null> {
    const to = address.trim().toLowerCase();
    if (!isEmail(to)) return null;
    return this.repos.emails.lastSentTo(ctx.orgId, ctx.userId, to);
  }

  async markSent(ctx: Ctx, emailId: string): Promise<boolean> {
    return (await this.repos.emails.markSent(ctx.orgId, emailId, ownerScope(ctx))).length > 0;
  }

  async markNotSent(ctx: Ctx, emailId: string): Promise<boolean> {
    return (await this.repos.emails.markNotSent(ctx.orgId, emailId, ownerScope(ctx))).length > 0;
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
