import type { Goal } from "@/lib/weekly-goals";

/** Weekly goals: the organization's default and each person's own. Every method takes the organization id. */
export interface GoalRepository {
  org(orgId: string): Promise<Goal>;
  setOrg(orgId: string, goal: Goal): Promise<void>;
  /** Active people with the numbers set for them (null = they use the default). */
  people(orgId: string): Promise<({ userId: string; name: string } & Goal)[]>;
  /** One person in this organization; false when they aren't a member. */
  setPerson(orgId: string, userId: string, goal: Goal): Promise<boolean>;
}
