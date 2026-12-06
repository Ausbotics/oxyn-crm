import "server-only";
import { startOfDayAgoIn, startOfDayIn, startOfMonthIn } from "@/lib/org-time";
import type { Pipeline } from "@/lib/deals";
import type { DigestExtra } from "@/lib/slack";
import type { Repositories } from "@/server/repositories";

export const COLD_AFTER_DAYS = 7;
const COLD_SHOWN = 5;
const DAY = 86_400_000;

export type DigestTeamParts = {
  names: Map<string, string>;
  yesterday: DigestExtra["yesterday"];
  pipeline: Pipeline;
};

export class DigestService {
  constructor(private readonly repos: Repositories) {}

  async extras(orgId: string, timeZone: string, now: Date = new Date(), only?: { heldBy: string }): Promise<DigestExtra> {
    const [team, cold] = await Promise.all([this.teamParts(orgId, timeZone, now), this.coldRows(orgId, now, only?.heldBy)]);
    return { cold: shapeCold(cold, team.names, now), pipeline: team.pipeline, yesterday: team.yesterday };
  }

  async forPerson(orgId: string, team: DigestTeamParts, heldBy: string, now: Date = new Date()): Promise<DigestExtra> {
    const cold = await this.coldRows(orgId, now, heldBy);
    return { cold: shapeCold(cold, team.names, now), pipeline: team.pipeline, yesterday: team.yesterday, pipelineLabel: "Team pipeline" };
  }

  async teamParts(orgId: string, timeZone: string, now: Date = new Date()): Promise<DigestTeamParts> {
    const [team, counts, pipeline] = await Promise.all([
      this.repos.members.listActive(orgId),
      this.repos.stats.countsByOwner(orgId, new Date(startOfDayAgoIn(now.getTime(), 1, timeZone)), new Date(startOfDayIn(now.getTime(), timeZone))),
      this.repos.leads.pipeline(orgId, new Date(startOfMonthIn(now.getTime(), timeZone))),
    ]);
    const names = new Map(team.map((m) => [m.userId, m.name]));
    const rows = counts
      .filter((c) => names.has(c.ownerId) && c.sent > 0)
      .map((c) => ({ name: names.get(c.ownerId)!, sent: c.sent }))
      .sort((a, b) => b.sent - a.sent || a.name.localeCompare(b.name));
    return { names, pipeline, yesterday: rows.length ? { total: rows.reduce((n, r) => n + r.sent, 0), rows } : null };
  }

  private coldRows(orgId: string, now: Date, heldBy?: string) {
    return this.repos.leads.cold(orgId, { before: new Date(now.getTime() - COLD_AFTER_DAYS * DAY), since: new Date(now.getTime() - (COLD_AFTER_DAYS + 1) * DAY), limit: COLD_SHOWN, heldBy });
  }
}

function shapeCold(cold: Awaited<ReturnType<Repositories["leads"]["cold"]>>, names: Map<string, string>, now: Date): NonNullable<DigestExtra["cold"]> {
  return {
    total: cold.total,
    fresh: cold.fresh,
    afterDays: COLD_AFTER_DAYS,
    shown: cold.rows.map((l) => ({
      id: l.id,
      label: l.name?.trim() || l.email,
      company: l.company ?? null,
      days: Math.max(COLD_AFTER_DAYS, Math.floor((now.getTime() - (l.contactedAt?.getTime() ?? now.getTime())) / DAY)),
      by: l.heldBy ? (names.get(l.heldBy) ?? null) : null,
    })),
  };
}

export const digestIsEmpty = (e: DigestExtra): boolean => !(e.cold && e.cold.fresh > 0) && !(e.yesterday && e.yesterday.total > 0);
