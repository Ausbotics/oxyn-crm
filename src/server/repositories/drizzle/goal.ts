import { and, eq, isNull } from "drizzle-orm";
import type { Db } from "@/db";
import { members, organizations, users } from "@/db/schema";
import type { Goal } from "@/lib/weekly-goals";
import type { GoalRepository } from "../contracts/goal";

export class DrizzleGoalRepository implements GoalRepository {
  constructor(private readonly db: Db) {}

  async org(orgId: string): Promise<Goal> {
    const [r] = await this.db.select({ activities: organizations.goalActivities, meetings: organizations.goalMeetings }).from(organizations).where(eq(organizations.id, orgId)).limit(1);
    return r ?? { activities: null, meetings: null };
  }

  async setOrg(orgId: string, g: Goal): Promise<void> {
    await this.db.update(organizations).set({ goalActivities: g.activities, goalMeetings: g.meetings }).where(eq(organizations.id, orgId));
  }

  async people(orgId: string) {
    return this.db
      .select({ userId: members.userId, name: users.name, activities: members.goalActivities, meetings: members.goalMeetings })
      .from(members)
      .innerJoin(users, eq(users.id, members.userId))
      .where(and(eq(members.organizationId, orgId), isNull(members.pausedAt)))
      .orderBy(users.name)
      .limit(500);
  }

  async setPerson(orgId: string, userId: string, g: Goal): Promise<boolean> {
    const rows = await this.db.update(members).set({ goalActivities: g.activities, goalMeetings: g.meetings }).where(and(eq(members.organizationId, orgId), eq(members.userId, userId))).returning({ id: members.id });
    return rows.length > 0;
  }
}
