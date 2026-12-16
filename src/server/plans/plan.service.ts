import "server-only";
import type { Repositories } from "@/server/repositories";
import {
  resolvePlan,
  upgradeMessage,
  type Feature,
  type OrgPlan,
} from "./plans";

export type { OrgPlan } from "./plans";

export class PlanLimitError extends Error {
  constructor(
    message: string,
    readonly feature?: Feature,
  ) {
    super(message);
    this.name = "PlanLimitError";
  }
}

export class PlanService {
  constructor(
    private readonly repos: Pick<
      Repositories,
      "organizations" | "payments" | "members" | "leads"
    >,
  ) {}

  async of(orgId: string, now: Date = new Date()): Promise<OrgPlan> {
    const [org, subscriptions] = await Promise.all([
      this.repos.organizations.findById(orgId),
      this.repos.payments.subscriptionsOf(orgId),
    ]);
    return resolvePlan(
      { trialEndsAt: org?.trialEndsAt ?? null, subscriptions },
      now,
    );
  }

  async has(orgId: string, feature: Feature): Promise<boolean> {
    return (await this.of(orgId)).has(feature);
  }

  /** Throws a PlanLimitError with a friendly message when the plan doesn't include the feature. */
  async require(orgId: string, feature: Feature): Promise<void> {
    if (!(await this.has(orgId, feature)))
      throw new PlanLimitError(upgradeMessage(feature), feature);
  }

  /** Null when one more person may join; otherwise why not. Only people who have joined count. */
  async roomForOneMore(orgId: string): Promise<string | null> {
    const [plan, people] = await Promise.all([
      this.of(orgId),
      this.repos.members.list(orgId),
    ]);
    if (people.length < plan.userLimit) return null;
    return plan.extraUsers
      ? `Your ${plan.name} plan has ${plan.userLimit} users and all are taken. An owner or admin can add more users on the Billing page.`
      : `The ${plan.name} plan is for up to ${plan.userLimit} people. An owner or admin can upgrade on the Billing page to add more.`;
  }

  /** How many more leads fit, or null for no limit. */
  async leadRoom(orgId: string): Promise<number | null> {
    const plan = await this.of(orgId);
    if (plan.leadLimit === null) return null;
    return Math.max(0, plan.leadLimit - (await this.repos.leads.total(orgId)));
  }

  static leadLimitMessage(limit: number): string {
    return `The Free plan holds up to ${limit} leads. An owner or admin can upgrade on the Billing page to add more.`;
  }
}
