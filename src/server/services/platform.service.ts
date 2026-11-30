import "server-only";
import type { PlatformRole } from "@/domain/types";
import { makeResetLink } from "@/server/auth/make-reset-link";
import type { AuditEntry, Repositories } from "@/server/repositories";
import { TeamError } from "./team.service";

export { TeamError as PlatformError };

/** Who is asking in the platform console. */
export type PlatformActor = { id: string; name: string };

const PAGE = 25;

/**
 * The platform console, for the super admin only (SUPERADMIN_EMAIL). Every method checks again
 * that the person asking really is the super admin, so a page that forgot to check can't leak anything.
 */
export class PlatformService {
  constructor(private readonly repos: Repositories) {}

  private async guard(actor: PlatformActor) {
    const me = await this.repos.users.findById(actor.id);
    if (!me || me.platformRole !== "superadmin" || !me.active) throw new TeamError("Only the platform admin can do this.");
  }

  private log(actor: PlatformActor, action: string, targetType: string, targetId: string, meta: Record<string, unknown>, orgId: string | null = null) {
    return this.repos.audit.record({ orgId, actorId: actor.id, action, targetType, targetId, meta });
  }

  async overview(actor: PlatformActor) {
    await this.guard(actor);
    const [totals, signups, orgs] = await Promise.all([
      this.repos.organizations.platformTotals(),
      this.repos.platformUsers.listAll({ limit: 8, offset: 0 }),
      this.repos.organizations.listAll({ limit: 6, offset: 0 }),
    ]);
    return { totals, recentUsers: signups.rows, recentOrgs: orgs.rows };
  }

  async organizations(actor: PlatformActor, opts: { search?: string; page?: number }) {
    await this.guard(actor);
    const page = Math.max(1, opts.page ?? 1);
    const r = await this.repos.organizations.listAll({ search: opts.search, limit: PAGE, offset: (page - 1) * PAGE });
    return { ...r, page, pages: Math.max(1, Math.ceil(r.total / PAGE)) };
  }

  async users(actor: PlatformActor, opts: { search?: string; page?: number }) {
    await this.guard(actor);
    const page = Math.max(1, opts.page ?? 1);
    const r = await this.repos.platformUsers.listAll({ search: opts.search, limit: PAGE, offset: (page - 1) * PAGE });
    return { ...r, page, pages: Math.max(1, Math.ceil(r.total / PAGE)) };
  }

  async activity(actor: PlatformActor, opts: { page?: number } = {}): Promise<{ rows: AuditEntry[]; page: number }> {
    await this.guard(actor);
    const page = Math.max(1, opts.page ?? 1);
    return { rows: await this.repos.audit.list(null, { limit: 50, offset: (page - 1) * 50 }), page };
  }

  /** A paused organization can't be used by its members until it is turned back on. */
  async setSuspended(actor: PlatformActor, orgId: string, suspended: boolean) {
    await this.guard(actor);
    const org = await this.repos.organizations.findById(orgId);
    if (!org) throw new TeamError("That organization doesn't exist any more.");
    await this.repos.organizations.setSuspended(orgId, suspended);
    await this.log(actor, suspended ? "org.suspend" : "org.unsuspend", "organization", orgId, { name: org.name }, orgId);
  }

  async deleteOrganization(actor: PlatformActor, orgId: string, typedName: string) {
    await this.guard(actor);
    const org = await this.repos.organizations.findById(orgId);
    if (!org) throw new TeamError("That organization doesn't exist any more.");
    if (typedName.trim() !== org.name) throw new TeamError(`Type the name exactly as it is shown: ${org.name}`);
    await this.repos.organizations.delete(orgId);
    await this.log(actor, "org.delete", "organization", orgId, { name: org.name, slug: org.slug, by: "platform" });
  }

  /** The owner to open an organization as (Better Auth impersonation), recorded first. */
  async ownerToOpen(actor: PlatformActor, orgId: string): Promise<{ userId: string; name: string }> {
    await this.guard(actor);
    const org = await this.repos.organizations.findById(orgId);
    if (!org) throw new TeamError("That organization doesn't exist any more.");
    const owner = (await this.repos.members.list(orgId)).find((m) => m.role === "owner" && m.active);
    if (!owner) throw new TeamError("This organization has no active owner to open it as.");
    if (owner.userId === actor.id) throw new TeamError("You are the owner of this organization. Switch to it from the menu instead.");
    await this.log(actor, "platform.impersonate", "user", owner.userId, { name: owner.name, org: org.name }, orgId);
    return { userId: owner.userId, name: owner.name };
  }

  /** Records "viewing as" a person before Better Auth starts it. */
  async beforeImpersonate(actor: PlatformActor, userId: string) {
    await this.guard(actor);
    if (userId === actor.id) throw new TeamError("That's you.");
    const u = await this.repos.users.findById(userId);
    if (!u) throw new TeamError("That person doesn't exist any more.");
    if (u.platformRole === "superadmin") throw new TeamError("You can't view the app as another platform admin.");
    if (!u.active) throw new TeamError("This person is paused, so they can't be opened.");
    await this.log(actor, "platform.impersonate", "user", userId, { name: u.name, email: u.email });
  }

  /** Blocked people can't sign in at all, and are signed out everywhere straight away. */
  async setBanned(actor: PlatformActor, userId: string, banned: boolean) {
    await this.guard(actor);
    if (userId === actor.id) throw new TeamError("You can't block yourself.");
    const u = await this.repos.users.findById(userId);
    if (!u) throw new TeamError("That person doesn't exist any more.");
    await this.repos.platformUsers.setBanned(userId, banned, banned ? "Blocked by the platform admin" : null);
    if (banned) await this.repos.platformUsers.revokeSessions(userId);
    await this.log(actor, banned ? "user.ban" : "user.unban", "user", userId, { name: u.name, email: u.email });
  }

  async setRole(actor: PlatformActor, userId: string, role: PlatformRole) {
    await this.guard(actor);
    if (userId === actor.id) throw new TeamError("You can't change your own platform role.");
    const u = await this.repos.users.findById(userId);
    if (!u) throw new TeamError("That person doesn't exist any more.");
    if (u.platformRole === role) return;
    await this.repos.platformUsers.setPlatformRole(userId, role);
    await this.log(actor, "user.platform_role", "user", userId, { name: u.name, email: u.email, from: u.platformRole, to: role });
  }

  async deleteUser(actor: PlatformActor, userId: string) {
    await this.guard(actor);
    if (userId === actor.id) throw new TeamError("You can't delete yourself.");
    const u = await this.repos.users.findById(userId);
    if (!u) return;
    if (u.platformRole === "superadmin") throw new TeamError("Make them a normal user first.");
    await this.repos.platformUsers.deleteForever(userId);
    await this.log(actor, "user.delete", "user", userId, { name: u.name, email: u.email });
  }

  /** A password reset link for anyone (shown to the platform admin to pass on). */
  async resetLink(actor: PlatformActor, userId: string): Promise<{ url: string; expiresAt: Date }> {
    await this.guard(actor);
    const u = await this.repos.users.findById(userId);
    if (!u) throw new TeamError("That person doesn't exist any more.");
    if (u.platformRole === "superadmin") throw new TeamError("Platform admins change their own password in Settings.");
    const link = await makeResetLink(u.email);
    await this.log(actor, "user.reset_link", "user", userId, { name: u.name, email: u.email });
    return link;
  }
}
