import "server-only";
import type { Repositories } from "@/server/repositories";
import type { DueFollowUpRecord, LeadTakenRecord } from "@/server/repositories/contracts/insights";
import type { SentEmailRecord } from "@/server/repositories/contracts/stats";
import { isManager, type Ctx } from "./base";
import { PlanService } from "@/server/plans/plan.service";

const DAY = 86_400_000;
export const EVERYONE = "everyone";

export type InsightsPerson = { id: string; name: string; role: "admin" | "user" };

export type InsightsView = {
  canSeeTeam: boolean;
  people: InsightsPerson[];
  viewing: string;
  person: { id: string; name: string };
  sent: SentEmailRecord[];
  leadsTaken: Date[];
  pipeline: LeadTakenRecord[];
  followUpsDue: DueFollowUpRecord[];
  openLeads: number | null;
  asOf: Date;
};

export class InsightsService {
  constructor(private readonly repos: Repositories) {}

  static canSeeTeam(ctx: Ctx): boolean {
    return isManager(ctx);
  }

  async view(ctx: Ctx, asked: string): Promise<InsightsView> {
    const now = new Date();
    const since = new Date(now.getTime() - 30 * DAY);
    // Everyone sees their own Insights; the whole team's needs a plan with teamInsights.
    const canSeeTeam = InsightsService.canSeeTeam(ctx) && (await new PlanService(this.repos).has(ctx.orgId, "teamInsights"));
    const me = { id: ctx.userId, name: ctx.userName };
    const { stats, insights } = this.repos;

    if (!canSeeTeam) {
      const [sent, leadsTaken, pipeline, followUpsDue] = await Promise.all([
        stats.sentEmails(ctx.orgId, { since, ownerId: ctx.userId }),
        stats.leadTakenTimes(ctx.orgId, ctx.userId, since),
        insights.leadsTakenSince(ctx.orgId, { since, holderIds: [ctx.userId], now }),
        insights.followUpsDue(ctx.orgId, { from: since, to: now, ownerIds: [ctx.userId] }),
      ]);
      return { canSeeTeam, people: [], viewing: ctx.userId, person: me, sent, leadsTaken, pipeline, followUpsDue, openLeads: null, asOf: now };
    }

    const members = await this.repos.members.listActive(ctx.orgId);
    const people: InsightsPerson[] = members.map((m) => ({ id: m.userId, name: m.name, role: m.role === "member" ? "user" : "admin" }));

    if (asked === EVERYONE) {
      const team = new Set(people.map((p) => p.id));
      const teamIds = [...team];
      const [sent, pipeline, followUpsDue, leadCounts] = await Promise.all([
        stats.sentEmails(ctx.orgId, { since }),
        insights.leadsTakenSince(ctx.orgId, { since, holderIds: teamIds, now }),
        insights.followUpsDue(ctx.orgId, { from: since, to: now, ownerIds: teamIds }),
        this.repos.leads.counts(ctx.orgId, ctx.userId, since),
      ]);
      return {
        canSeeTeam,
        people,
        viewing: EVERYONE,
        person: me,
        sent: sent.filter((e) => team.has(e.ownerId)),
        leadsTaken: [],
        pipeline: pipeline.filter((l) => team.has(l.heldBy)),
        followUpsDue: followUpsDue.filter((f) => team.has(f.ownerId)),
        openLeads: leadCounts.open,
        asOf: now,
      };
    }

    const other = asked && asked !== ctx.userId ? people.find((p) => p.id === asked) : undefined;
    const person = other ? { id: other.id, name: other.name } : me;
    const [sent, leadsTaken, pipeline, followUpsDue] = await Promise.all([
      stats.sentEmails(ctx.orgId, { since, ownerId: person.id }),
      stats.leadTakenTimes(ctx.orgId, person.id, since),
      insights.leadsTakenSince(ctx.orgId, { since, holderIds: [person.id], now }),
      insights.followUpsDue(ctx.orgId, { from: since, to: now, ownerIds: [person.id] }),
    ]);
    return { canSeeTeam, people, viewing: person.id, person, sent, leadsTaken, pipeline, followUpsDue, openLeads: null, asOf: now };
  }
}
