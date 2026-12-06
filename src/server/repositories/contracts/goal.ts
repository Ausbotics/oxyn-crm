import type { Goal } from "@/lib/weekly-goals";

export interface GoalRepository {
  org(orgId: string): Promise<Goal>;
  setOrg(orgId: string, goal: Goal): Promise<void>;
  people(orgId: string): Promise<({ userId: string; name: string } & Goal)[]>;
  forPerson(orgId: string, userId: string): Promise<Goal | null>;
  setPerson(orgId: string, userId: string, goal: Goal): Promise<boolean>;
  saveAll(
    orgId: string,
    org: Goal,
    people: [userId: string, goal: Goal][],
  ): Promise<{ people: number }>;
}
