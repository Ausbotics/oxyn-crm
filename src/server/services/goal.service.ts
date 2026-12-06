import "server-only";
import { readGoal, type Goal, type GoalProgress } from "@/lib/weekly-goals";
import { startOfWeekIn } from "@/lib/org-time";
import type { Repositories } from "@/server/repositories";
import { isManager, type Ctx } from "./base";
import { PlanService } from "@/server/plans/plan.service";
import { upgradeMessage } from "@/server/plans/plans";

const DAY = 86_400_000;
const BAD_GOAL = "Goals are whole numbers up to 10,000. Leave blank or type 0 for none.";

export type GoalForm = { org: { activities: unknown; meetings: unknown }; people: Record<string, { activities: unknown; meetings: unknown }> };

export class GoalService {
  constructor(private readonly repos: Repositories) {}

  async settings(ctx: Ctx) {
    if (!isManager(ctx)) return null;
    const [org, people] = await Promise.all([this.repos.goals.org(ctx.orgId), this.repos.goals.people(ctx.orgId)]);
    return { org, people };
  }

  async save(ctx: Ctx, form: GoalForm): Promise<{ ok: true; skipped: number } | { ok: false; error: string }> {
    if (!isManager(ctx)) return { ok: false, error: "Only an owner or admin can set goals." };
    if (!(await new PlanService(this.repos).has(ctx.orgId, "goals"))) return { ok: false, error: upgradeMessage("goals") };
    const read = (a: unknown, m: unknown): Goal | null => {
      const x = readGoal(a);
      const y = readGoal(m);
      return x === undefined || y === undefined ? null : { activities: x, meetings: y };
    };
    const org = read(form.org.activities, form.org.meetings);
    if (!org) return { ok: false, error: BAD_GOAL };
    const team = new Set((await this.repos.goals.people(ctx.orgId)).map((p) => p.userId));
    const each: [string, Goal][] = [];
    let skipped = 0;
    for (const [userId, v] of Object.entries(form.people)) {
      if (!team.has(userId)) {
        skipped++;
        continue;
      }
      const g = read(v.activities, v.meetings);
      if (!g) return { ok: false, error: BAD_GOAL };
      each.push([userId, g]);
    }
    const saved = await this.repos.goals.saveAll(ctx.orgId, org, each);
    skipped += each.length - saved.people;
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "goals.save", targetType: "organization", targetId: ctx.orgId, meta: { people: saved.people, skipped } });
    return { ok: true, skipped };
  }

  /** Null when no goal is set, or the plan doesn't include weekly goals. */
  async progress(ctx: Pick<Ctx, "orgId" | "userId">, now: Date = new Date()): Promise<GoalProgress | null> {
    if (!(await new PlanService(this.repos).has(ctx.orgId, "goals"))) return null;
    const [org, mine, orgRow] = await Promise.all([this.repos.goals.org(ctx.orgId), this.repos.goals.forPerson(ctx.orgId, ctx.userId), this.repos.organizations.findById(ctx.orgId)]);
    const activities = mine?.activities ?? org.activities;
    const meetings = mine?.meetings ?? org.meetings;
    if (activities === null && meetings === null) return null;
    const zone = orgRow?.timezone ?? "UTC";
    const start = startOfWeekIn(now.getTime(), zone);
    const weekStart = new Date(start);
    const weekEnd = new Date(startOfWeekIn(start + 8 * DAY, zone));
    const [row] = await this.repos.reports.perPerson(ctx.orgId, weekStart, weekEnd, ctx.userId);
    return { weekStart, weekEnd, activities: { done: row?.activities ?? 0, target: activities }, meetings: { done: row?.meetings ?? 0, target: meetings } };
  }
}
