import { and, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { members, organizations, users } from "@/db/schema";
import type { Goal } from "@/lib/weekly-goals";
import type { GoalRepository } from "../contracts/goal";
import { rowsOf } from "./email-parts/shared";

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

  async forPerson(orgId: string, userId: string): Promise<Goal | null> {
    const [r] = await this.db
      .select({ activities: members.goalActivities, meetings: members.goalMeetings })
      .from(members)
      .where(and(eq(members.organizationId, orgId), eq(members.userId, userId)))
      .limit(1);
    return r ?? null;
  }

  async setPerson(orgId: string, userId: string, g: Goal): Promise<boolean> {
    const rows = await this.db.update(members).set({ goalActivities: g.activities, goalMeetings: g.meetings }).where(and(eq(members.organizationId, orgId), eq(members.userId, userId))).returning({ id: members.id });
    return rows.length > 0;
  }

  async saveAll(orgId: string, org: Goal, people: [userId: string, goal: Goal][]): Promise<{ people: number }> {
    if (people.length === 0) {
      await this.setOrg(orgId, org);
      return { people: 0 };
    }
    const values = sql.join(
      people.map(([userId, g]) => sql`(${userId}::text, ${g.activities}::int, ${g.meetings}::int)`),
      sql`, `,
    );
    const result = await this.db.execute(sql`
      WITH org_goal AS (
        UPDATE organizations SET goal_activities = ${org.activities}::int, goal_meetings = ${org.meetings}::int WHERE id = ${orgId} RETURNING id
      ),
      v (user_id, a, m) AS (VALUES ${values}),
      person_goal AS (
        UPDATE members SET goal_activities = v.a, goal_meetings = v.m FROM v
        WHERE members.organization_id = ${orgId} AND members.user_id = v.user_id
        RETURNING members.id
      )
      SELECT (SELECT count(*) FROM person_goal)::int AS people, (SELECT count(*) FROM org_goal)::int AS org`);
    const [r] = rowsOf<{ people: number }>(result);
    return { people: Number(r?.people ?? 0) };
  }
}
