import "server-only";
import { readGoal, type Goal, type GoalProgress } from "@/lib/weekly-goals";
import { startOfWeekIn } from "@/lib/org-time";
import type { Repositories } from "@/server/repositories";
import { isManager, type Ctx } from "./base";

const WEEK = 7 * 86_400_000;

export type GoalForm = { org: { activities: unknown; meetings: unknown }; people: Record<string, { activities: unknown; meetings: unknown }> };

/**
 * Weekly goals. Owners and admins set a default for everyone and, if they like, each person's own numbers. Each person
 * sees their own progress for the current week (Monday to Sunday in the organization's time zone).
 */
export class GoalService {
  constructor(private readonly repos: Repositories) {}

  async settings(ctx: Ctx) {
    if (!isManager(ctx)) return null;
    const [org, people] = await Promise.all([this.repos.goals.org(ctx.orgId), this.repos.goals.people(ctx.orgId)]);
    return { org, people };
  }

  async save(ctx: Ctx, form: GoalForm): Promise<{ ok: true } | { ok: false; error: string }> {
    if (!isManager(ctx)) return { ok: false, error: "Only an owner or admin can set goals." };
    const read = (a: unknown, m: unknown): Goal | null => {
      const x = readGoal(a);
      const y = readGoal(m);
      return x === undefined || y === undefined ? null : { activities: x, meetings: y };
    };
    const org = read(form.org.activities, form.org.meetings);
    if (!org) return { ok: false, error: "Goals are whole numbers from 1 to 10,000, or leave blank for none." };
    const team = new Set((await this.repos.goals.people(ctx.orgId)).map((p) => p.userId));
    const each: [string, Goal][] = [];
    for (const [userId, v] of Object.entries(form.people)) {
      if (!team.has(userId)) continue;
      const g = read(v.activities, v.meetings);
      if (!g) return { ok: false, error: "Goals are whole numbers from 1 to 10,000, or leave blank for none." };
      each.push([userId, g]);
    }
    await this.repos.goals.setOrg(ctx.orgId, org);
    for (const [userId, g] of each) await this.repos.goals.setPerson(ctx.orgId, userId, g);
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "goals.save", targetType: "organization", targetId: ctx.orgId });
    return { ok: true };
  }

  /** This person's week so far against their target (their own numbers, else the default). Null when no goal is set. */
  async progress(ctx: Pick<Ctx, "orgId" | "userId">, now: Date = new Date()): Promise<GoalProgress | null> {
    const [org, people, orgRow] = await Promise.all([this.repos.goals.org(ctx.orgId), this.repos.goals.people(ctx.orgId), this.repos.organizations.findById(ctx.orgId)]);
    const mine = people.find((p) => p.userId === ctx.userId);
    const activities = mine?.activities ?? org.activities;
    const meetings = mine?.meetings ?? org.meetings;
    if (activities === null && meetings === null) return null;
    const weekStart = new Date(startOfWeekIn(now.getTime(), orgRow?.timezone ?? "UTC"));
    const weekEnd = new Date(weekStart.getTime() + WEEK);
    const row = (await this.repos.reports.perPerson(ctx.orgId, weekStart, weekEnd)).find((r) => r.userId === ctx.userId);
    return { weekStart, weekEnd, activities: { done: row?.activities ?? 0, target: activities }, meetings: { done: row?.meetings ?? 0, target: meetings } };
  }
}
