import "server-only";
import { hashPassword, isWeakPassword, WEAK_PASSWORD_MESSAGE } from "@/server/auth/passwords";
import type { Repositories } from "@/server/repositories";
import { TeamError } from "./team.service";

/** Account set-up from an invite link (a sign-in job, so it lives apart from the team rules). */
export class InviteAccountService {
  constructor(private readonly repos: Repositories) {}

  /**
   * A person who already has an account row but never had a password (moved over from the old sign-in)
   * chooses one from their invite link. Only for a pending, unexpired invitation to exactly that email,
   * never for an account that already has a password, and never for one that already belongs to an organization:
   * otherwise an admin of ANY organization could invite that email, set the password themselves and walk
   * into the other organizations that person is in.
   */
  async setPasswordFromInvite(invitationId: string, password: string): Promise<void> {
    if (password.length < 8) throw new TeamError("Your password needs at least 8 characters.");
    if (password.length > 128) throw new TeamError("That password is too long. Use 128 characters or fewer.");
    if (isWeakPassword(password)) throw new TeamError(WEAK_PASSWORD_MESSAGE);
    const inv = await this.repos.invitations.findDetail(invitationId);
    if (!inv || inv.status !== "pending" || inv.expiresAt < new Date() || inv.orgSuspended) throw new TeamError("This invite link doesn't work any more. Ask your admin for a new one.");
    const email = inv.email.trim().toLowerCase();
    const user = await this.repos.users.findByEmail(email);
    if (!user || user.email.toLowerCase() !== email || !user.active) throw new TeamError("This invite link doesn't work any more. Ask your admin for a new one.");
    if ((await this.repos.users.hasPassword(email)) || (await this.repos.users.credentialHash(user.id))) {
      throw new TeamError("You already have a password. Sign in to join.");
    }
    if ((await this.repos.members.listForUser(user.id)).length > 0) {
      throw new TeamError("This account already belongs to an organization. Ask that organization's owner or admin for a password reset link.");
    }
    await this.repos.users.setCredentialHash(user.id, await hashPassword(password));
    await this.repos.audit.record({ orgId: inv.orgId, actorId: user.id, action: "member.password_set", targetType: "user", targetId: user.id, meta: { name: user.name } });
  }
}
