import "server-only";
import type { OrgRole } from "@/domain/types";
import { isEmail } from "@/lib/format";
import { makeResetLink } from "@/server/auth/make-reset-link";
import type { AuditEntry, InvitationRecord, MemberRecord, Repositories } from "@/server/repositories";
import { isManager, type Ctx } from "./base";
import { NotificationService } from "./notification.service";

/** A rule was broken: the message is shown to the person as it is, so it is written in plain words. */
export class TeamError extends Error {}

/** How long an invite link works. */
export const INVITE_DAYS = 7;

const ROLE_WORD: Record<OrgRole, string> = { owner: "an owner", admin: "an admin", member: "a member" };

/** One person on the Team page, with what they did (all time, this organization only). */
export type TeamMember = MemberRecord & {
  /** Emails marked sent. */
  sent: number;
  /** Sent emails that were for a lead from the lead list (leads contacted). */
  leadEmails: number;
  /** Sent follow-ups (the second or later email of a chain). */
  followUps: number;
};

export type TeamOverview = {
  members: TeamMember[];
  /** The whole team, last 30 days. */
  month: { sent: number; leadEmails: number; followUps: number };
};

/**
 * The team inside one organization: who is in it, their roles, pausing and removing people,
 * invitations and the activity list. Every method checks who is asking (Ctx) itself.
 *
 * Rules: owners and admins manage the team. Only an owner can make someone an owner, change an
 * owner's or an admin's role, or pause or remove an admin or an owner. There is always at least one owner.
 */
export class TeamService {
  constructor(private readonly repos: Repositories) {}

  /** How many owners an organization has (the settings page warns the last owner). */
  countOwners(orgId: string) {
    return this.repos.members.countOwners(orgId);
  }

  private requireManager(ctx: Ctx) {
    if (!isManager(ctx)) throw new TeamError("Only owners and admins can manage the team.");
  }

  private async target(ctx: Ctx, userId: string): Promise<MemberRecord> {
    const m = await this.repos.members.find(ctx.orgId, userId);
    if (!m) throw new TeamError("That person is no longer in this organization.");
    return m;
  }

  /** True when someone other than `exceptUserId` is an owner who can sign in here right now (not paused). */
  private async hasOtherActiveOwner(orgId: string, exceptUserId: string): Promise<boolean> {
    return (await this.repos.members.list(orgId)).some((o) => o.role === "owner" && o.active && o.userId !== exceptUserId);
  }

  /** Only owners may touch owners and admins. */
  private guardSenior(ctx: Ctx, m: MemberRecord, what: string) {
    if (m.role !== "member" && ctx.orgRole !== "owner") throw new TeamError(`Only an owner can ${what} ${ROLE_WORD[m.role]}.`);
  }

  async overview(ctx: Ctx): Promise<TeamOverview> {
    this.requireManager(ctx);
    const monthAgo = new Date(Date.now() - 30 * 86_400_000);
    const [members, sent] = await Promise.all([this.repos.members.list(ctx.orgId), this.repos.stats.sentEmails(ctx.orgId)]);
    const by = new Map<string, Omit<TeamMember, keyof MemberRecord>>();
    const month = { sent: 0, leadEmails: 0, followUps: 0 };
    for (const e of sent) {
      const c = by.get(e.ownerId) ?? { sent: 0, leadEmails: 0, followUps: 0 };
      c.sent++;
      if (e.forLead) c.leadEmails++;
      if (e.followUp) c.followUps++;
      by.set(e.ownerId, c);
      if (e.sentAt >= monthAgo) {
        month.sent++;
        if (e.forLead) month.leadEmails++;
        if (e.followUp) month.followUps++;
      }
    }
    return {
      members: members.map((m) => ({ ...m, ...(by.get(m.userId) ?? { sent: 0, leadEmails: 0, followUps: 0 }) })),
      month,
    };
  }

  async setRole(ctx: Ctx, userId: string, role: OrgRole): Promise<void> {
    this.requireManager(ctx);
    const m = await this.target(ctx, userId);
    if (m.role === role) return;
    if (role === "owner" && ctx.orgRole !== "owner") throw new TeamError("Only an owner can make someone an owner.");
    this.guardSenior(ctx, m, "change the role of");
    // A paused owner can't act, so they don't count: otherwise the last working owner could step down and lock everyone out.
    if (m.role === "owner" && !(await this.hasOtherActiveOwner(ctx.orgId, userId))) {
      throw new TeamError("Every organization needs at least one owner who isn't paused. Make someone else an owner first.");
    }
    await this.repos.members.setRole(ctx.orgId, userId, role);
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "member.role", targetType: "user", targetId: userId, meta: { name: m.name, from: m.role, to: role } });
    if (userId !== ctx.userId) {
      const org = await this.repos.organizations.findById(ctx.orgId);
      await (new NotificationService(this.repos)).notify({
        orgId: ctx.orgId,
        userId,
        kind: "team",
        title: `You are now ${ROLE_WORD[role]} of ${org?.name ?? "your organization"}`,
        body: `${ctx.userName} changed your role.`,
        href: role === "member" ? "/" : "/team",
      });
    }
  }

  /**
   * Pausing stops the person using THIS organization straight away (on their next page they are moved to
   * another organization they belong to, or told this one is paused). Their other organizations keep working.
   */
  async setActive(ctx: Ctx, userId: string, active: boolean): Promise<void> {
    this.requireManager(ctx);
    if (userId === ctx.userId) throw new TeamError("You can't pause your own account.");
    const m = await this.target(ctx, userId);
    this.guardSenior(ctx, m, active ? "turn back on" : "pause");
    await this.repos.members.setPaused(ctx.orgId, userId, !active);
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: active ? "member.unpause" : "member.pause", targetType: "user", targetId: userId, meta: { name: m.name } });
  }

  /** Takes the person out of this organization. Their account stays (they may be in other organizations). */
  async remove(ctx: Ctx, userId: string): Promise<void> {
    this.requireManager(ctx);
    if (userId === ctx.userId) throw new TeamError("You can't remove yourself.");
    const m = await this.target(ctx, userId);
    this.guardSenior(ctx, m, "remove");
    if (m.role === "owner" && !(await this.hasOtherActiveOwner(ctx.orgId, userId))) {
      throw new TeamError("Every organization needs at least one owner who isn't paused.");
    }
    await this.repos.members.remove(ctx.orgId, userId);
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "member.remove", targetType: "user", targetId: userId, meta: { name: m.name, email: m.email } });
  }

  /** An admin changes someone's name or the email they sign in with. */
  async updateMember(ctx: Ctx, userId: string, input: { name: string; email: string }): Promise<{ field?: "name" | "email" }> {
    this.requireManager(ctx);
    const m = await this.target(ctx, userId);
    if (userId !== ctx.userId) {
      this.guardSenior(ctx, m, "edit");
      if ((await this.repos.users.findById(userId))?.platformRole === "superadmin") throw new TeamError("Platform admins edit their own details in Settings.");
    }
    const name = input.name.trim().slice(0, 80);
    const email = input.email.trim().toLowerCase();
    if (!name) throw Object.assign(new TeamError("Add their name so you can tell people apart."), { field: "name" as const });
    if (!isEmail(email)) throw Object.assign(new TeamError("That email address doesn't look right. It should look like riya@acme.com."), { field: "email" as const });
    // Your own sign-in email is changed in Settings, which asks for your password first.
    if (userId === ctx.userId && email !== m.email.toLowerCase()) throw Object.assign(new TeamError("Change your own email in Settings. It asks for your password."), { field: "email" as const });
    if (await this.repos.users.emailTaken(email, userId)) throw Object.assign(new TeamError("Someone else already uses that email."), { field: "email" as const });
    // The name and the email belong to the person's one account, which every organization they are in shows.
    // An admin here must not rewrite them for people who also belong elsewhere.
    if (userId !== ctx.userId && (name !== m.name.trim().slice(0, 80) || email !== m.email.toLowerCase()) && (await this.repos.members.listForUser(userId)).length > 1) {
      if (email !== m.email.toLowerCase()) {
        throw Object.assign(new TeamError(`${m.name} is also in other organizations, so only they can change the email they sign in with.`), { field: "email" as const });
      }
      throw Object.assign(new TeamError(`${m.name} is also in other organizations, so only they can change their name.`), { field: "name" as const });
    }
    const ok = await this.repos.users.updateProfile(userId, { name, email });
    if (!ok) throw new TeamError("That person is no longer in this organization.");
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "member.edit", targetType: "user", targetId: userId, meta: { name, email, before: { name: m.name, email: m.email } } });
    return {};
  }

  /**
   * A password reset link for someone in this organization (the app never sends email, so it is shown
   * to the admin to pass on). Owners and admins can only be done by an owner. Someone who also belongs
   * to other organizations is refused: otherwise an admin here could take over their account there.
   */
  async resetLink(ctx: Ctx, userId: string): Promise<{ url: string; expiresAt: Date }> {
    this.requireManager(ctx);
    if (userId === ctx.userId) throw new TeamError("To change your own password, use Settings.");
    const m = await this.target(ctx, userId);
    this.guardSenior(ctx, m, "make a reset link for");
    const u = await this.repos.users.findById(userId);
    if (!u || u.platformRole === "superadmin") throw new TeamError("A reset link can't be made for this person.");
    if ((await this.repos.members.listForUser(userId)).length > 1) {
      throw new TeamError(`${m.name} is also in other organizations, so only they or the OxynCRM team can reset their password.`);
    }
    const link = await makeResetLink(m.email);
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "member.reset_link", targetType: "user", targetId: userId, meta: { name: m.name } });
    return link;
  }

  /* ---------- Invitations ---------- */

  async listInvitations(ctx: Ctx): Promise<InvitationRecord[]> {
    this.requireManager(ctx);
    return this.repos.invitations.listPending(ctx.orgId);
  }

  /** Makes an invite link for this email. An older link for the same email stops working. */
  async invite(ctx: Ctx, input: { email: string; role: OrgRole }): Promise<InvitationRecord> {
    this.requireManager(ctx);
    const email = input.email.trim().toLowerCase();
    if (!isEmail(email)) throw new TeamError("That email address doesn't look right. It should look like riya@acme.com.");
    if (input.role === "owner" && ctx.orgRole !== "owner") throw new TeamError("Only an owner can invite another owner.");
    const existing = await this.repos.users.findByEmail(email);
    if (existing && (await this.repos.members.find(ctx.orgId, existing.id))) throw new TeamError(`${existing.name} is already in this organization.`);
    await this.repos.invitations.cancelPendingFor(ctx.orgId, email);
    const inv = await this.repos.invitations.create({
      orgId: ctx.orgId,
      email,
      role: input.role,
      inviterId: ctx.userId,
      expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000),
    });
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "invite.create", targetType: "invitation", targetId: inv.id, meta: { email, role: input.role } });
    return inv;
  }

  /** A fresh link for the same person (the old one stops working). */
  async resend(ctx: Ctx, invitationId: string): Promise<InvitationRecord> {
    this.requireManager(ctx);
    const old = await this.repos.invitations.findInOrg(ctx.orgId, invitationId);
    if (!old || old.status !== "pending") throw new TeamError("That invite was already used or cancelled.");
    if (old.role === "owner" && ctx.orgRole !== "owner") throw new TeamError("Only an owner can invite another owner.");
    return this.invite(ctx, { email: old.email, role: old.role });
  }

  async cancel(ctx: Ctx, invitationId: string): Promise<void> {
    this.requireManager(ctx);
    const inv = await this.repos.invitations.findInOrg(ctx.orgId, invitationId);
    if (!inv || inv.status !== "pending") return;
    await this.repos.invitations.setStatus(ctx.orgId, invitationId, "canceled");
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "invite.cancel", targetType: "invitation", targetId: invitationId, meta: { email: inv.email } });
  }

  /**
   * After someone accepted an invitation (through Better Auth): note it in the activity list and tell
   * the organization's admins. Only counts once, right after joining.
   */
  async joined(person: { id: string; name: string; email: string }, invitationId: string): Promise<{ orgId: string } | null> {
    const inv = await this.repos.invitations.findDetail(invitationId);
    if (!inv || inv.status !== "accepted" || inv.email.toLowerCase() !== person.email.toLowerCase()) return null;
    const m = await this.repos.members.find(inv.orgId, person.id);
    if (!m) return null;
    if (Date.now() - m.joinedAt.getTime() > 10 * 60_000) return { orgId: inv.orgId };
    await this.repos.audit.record({ orgId: inv.orgId, actorId: person.id, action: "member.join", targetType: "user", targetId: person.id, meta: { name: person.name, email: person.email, role: m.role, invitedBy: inv.inviterName } });
    await (new NotificationService(this.repos)).notifyOrgAdmins(
      inv.orgId,
      { kind: "team", title: `${person.name} joined ${inv.orgName}`, body: `They joined as ${ROLE_WORD[m.role]} with your invite link.`, href: "/team" },
      person.id,
    );
    return { orgId: inv.orgId };
  }

  async activity(ctx: Ctx, opts: { limit?: number; offset?: number } = {}): Promise<AuditEntry[]> {
    this.requireManager(ctx);
    return this.repos.audit.list(ctx.orgId, { limit: opts.limit ?? 50, offset: opts.offset ?? 0 });
  }
}
