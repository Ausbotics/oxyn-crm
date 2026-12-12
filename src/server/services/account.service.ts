import "server-only";
import type { Repositories } from "@/server/repositories";
import { TeamError } from "./team.service";

/** Subscription states that still bill. Mirrors PAYING in billing.service.ts. */
const BILLING = new Set(["active", "trialing", "past_due"]);

/**
 * Self-service account deletion (GDPR Art. 17, CCPA, DPDP). The caller must already have re-checked the
 * person's password. Rules:
 *  - a platform admin can't delete themselves here (that account is managed from server settings);
 *  - an organization the person is the only member of is deleted with them, unless it still pays;
 *  - the only active owner of an organization with other people must hand over ownership first.
 */
export class AccountService {
  constructor(private readonly repos: Repositories) {}

  async deleteSelf(person: { id: string; platformRole: string }): Promise<{ deletedOrgs: number }> {
    if (person.platformRole === "superadmin") {
      throw new TeamError("Platform admin accounts are set up from the server settings and can't be deleted here.");
    }
    const solo: { id: string; name: string; slug: string }[] = [];
    for (const m of await this.repos.members.listForUser(person.id)) {
      if (m.role !== "owner") continue;
      const others = (await this.repos.members.list(m.orgId)).filter((p) => p.userId !== person.id);
      if (others.length === 0) {
        solo.push({ id: m.orgId, name: m.name, slug: m.slug });
        continue;
      }
      if (!others.some((p) => p.role === "owner" && p.active && !p.paused)) {
        throw new TeamError(`You're the only owner of ${m.name}. Make someone else an owner on the Team page first, or delete the organization.`);
      }
    }
    for (const org of solo) {
      const subs = await this.repos.payments.subscriptionsOf(org.id);
      if (subs.some((s) => BILLING.has(s.status) && !s.cancelAtPeriodEnd)) {
        throw new TeamError(`${org.name} still has a paid plan. Cancel it on the Billing page first, so you aren't charged after your account is gone.`);
      }
    }
    for (const org of solo) {
      await this.repos.organizations.delete(org.id);
      await this.repos.audit.record({ orgId: null, actorId: person.id, action: "org.delete", targetType: "organization", targetId: org.id, meta: { name: org.name, slug: org.slug, by: "account deletion" } });
    }
    // No name or email in the entry: the point is that this person's details are gone.
    await this.repos.audit.record({ orgId: null, actorId: null, action: "account.delete", targetType: "user", targetId: person.id });
    await this.repos.audit.forgetPerson(person.id);
    await this.repos.platformUsers.deleteForever(person.id);
    return { deletedOrgs: solo.length };
  }
}
