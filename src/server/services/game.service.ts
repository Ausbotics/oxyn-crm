import "server-only";
import type { SeenCelebration } from "@/server/repositories/contracts/compliance";
import type { MemberRecord } from "@/server/repositories/contracts/core";
import type { OwnerTotalsRecord } from "@/server/repositories/contracts/stats";
import { levelFor, points, rank, type Level, type StampFacts } from "@/lib/game";
import type { WeekRow } from "@/lib/goals";
import { startOfDayAgoIn, startOfWeekIn, weekKeyIn } from "@/lib/org-time";
import type { Ctx, RepoSlice } from "./base";
import { buildLeaderboardView, type LeaderboardView } from "./leaderboard-view";

export type { LeaderboardView } from "./leaderboard-view";

const DAY = 86_400_000;

export type Who = Pick<Ctx, "userId" | "orgId">;

export type GameFacts = Omit<StampFacts, "bestStreak90">;

export type GameState = {
  total: number;
  level: Level;
  facts: GameFacts;
  times: string[];
};

export type LiveState = {
  orgId: string;
  position: number | null;
  weekKey: string;
  lastWeekPlace: 1 | 2 | 3 | null;
  leadTimes: string[];
  /** Daily/weekly celebrations this person has already seen (any device), from the last ~10 days. */
  seen: SeenCelebration[];
};

export type BoardPlace = { position: number | null; of: number; points: number; toNext: number | null };

export type BoardPerson = { id: string; name: string; admin: boolean };

export type BoardTotals = {
  owner: string;
  sent: number;
  leadEmails: number;
  beforeSent: number;
  beforeLeadEmails: number;
  sent30: number;
  leadEmails30: number;
  allSent: number;
  allLeadEmails: number;
};

export type Board = {
  people: BoardPerson[];
  totals: BoardTotals[];
  recent: { owner: string; at: Date; forLead: boolean }[];
};

const isAdmin = (m: MemberRecord) => m.role === "owner" || m.role === "admin";
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
const emptyTotals = (owner: string): BoardTotals => ({
  owner,
  sent: 0,
  leadEmails: 0,
  beforeSent: 0,
  beforeLeadEmails: 0,
  sent30: 0,
  leadEmails30: 0,
  allSent: 0,
  allLeadEmails: 0,
});

export class GameService {
  constructor(private readonly repos: RepoSlice<"stats" | "members" | "organizations" | "celebrationsSeen">) {}

  private async team(orgId: string): Promise<BoardPerson[]> {
    const members = await this.repos.members.listActive(orgId);
    return members.map((m) => ({ id: m.userId, name: m.name, admin: isAdmin(m) })).sort(byName);
  }

  async myGame(who: Who): Promise<GameState> {
    const s = await this.repos.stats.ownerSummary(who.orgId, who.userId);
    const total = points(s);
    return {
      total,
      level: levelFor(total),
      facts: {
        sent: s.sent,
        leadEmails: s.leadEmails,
      },
      times: s.recentSends.map((d) => d.toISOString()),
    };
  }

  async live(who: Who): Promise<LiveState> {
    const now = new Date();
    const zone = (await this.repos.organizations.findById(who.orgId))?.timezone ?? "UTC";
    const weekStart = new Date(startOfDayAgoIn(now.getTime(), 6, zone));
    const monday = new Date(startOfWeekIn(now.getTime(), zone));
    const lastMonday = new Date(startOfDayAgoIn(monday.getTime() + 12 * 3_600_000, 7, zone));
    const twoDays = new Date(now.getTime() - 2 * DAY);

    const [team, week, last, held, seen] = await Promise.all([
      this.team(who.orgId),
      this.repos.stats.countsByOwner(who.orgId, weekStart),
      this.repos.stats.countsByOwner(who.orgId, lastMonday, monday),
      this.repos.stats.leadTakenTimes(who.orgId, who.userId, twoDays),
      this.repos.celebrationsSeen.recent(who.userId, who.orgId, new Date(now.getTime() - 10 * DAY)),
    ]);

    const place = (counts: typeof week) => {
      const by = new Map(counts.map((c) => [c.ownerId, c]));
      const ranked = rank(team.map((p) => ({ id: p.id, name: p.name, points: points(by.get(p.id) ?? { sent: 0, leadEmails: 0 }) })));
      const mine = ranked.find((r) => r.id === who.userId);
      return mine && mine.points > 0 ? mine.position : null;
    };
    const lastPlace = place(last);
    return {
      orgId: who.orgId,
      position: place(week),
      weekKey: weekKeyIn(now.getTime(), zone),
      lastWeekPlace: lastPlace !== null && lastPlace <= 3 ? (lastPlace as 1 | 2 | 3) : null,
      leadTimes: held.map((d) => d.toISOString()),
      seen,
    };
  }

  async boardPlace(who: Who): Promise<BoardPlace> {
    const [team, counts] = await Promise.all([this.team(who.orgId), this.repos.stats.countsByOwner(who.orgId, new Date(Date.now() - 30 * DAY))]);
    const by = new Map(counts.map((c) => [c.ownerId, c]));
    const ranked = rank(team.map((p) => ({ id: p.id, name: p.name, points: points(by.get(p.id) ?? { sent: 0, leadEmails: 0 }) })));
    const mine = ranked.find((r) => r.id === who.userId);
    const above = mine && mine.points > 0 ? ranked.filter((r) => r.points > mine.points).at(-1) : undefined;
    return { position: mine?.position ?? null, of: ranked.length, points: mine?.points ?? 0, toNext: above && mine ? above.points - mine.points : null };
  }

  async board(who: Who, window: { since: Date; before: Date; now: number }): Promise<Board> {
    const since90 = new Date(window.now - 90 * DAY);
    const [people, totals, recentRows] = await Promise.all([
      this.team(who.orgId),
      this.repos.stats.ownerTotals(who.orgId, { since: window.since, before: window.before, since30: new Date(window.now - 30 * DAY) }),
      this.repos.stats.sentEmails(who.orgId, { since: since90, limit: 20000 }),
    ]);
    const by = new Map(totals.map((t) => [t.ownerId, t]));
    const onBoard = new Set(people.map((p) => p.id));
    const recent = recentRows.filter((r) => onBoard.has(r.ownerId)).map((r) => ({ owner: r.ownerId, at: r.sentAt, forLead: r.forLead }));
    return { people, totals: people.map((p) => toBoardTotals(p.id, by.get(p.id))), recent };
  }

  async leaderboardView(who: Who, period: { days: number | null }, now: number = Date.now()): Promise<LeaderboardView> {
    const since = period.days ? new Date(now - period.days * DAY) : new Date(0);
    const before = period.days ? new Date(now - 2 * period.days * DAY) : new Date(0);
    return buildLeaderboardView(who.userId, await this.board(who, { since, before, now }), now);
  }

  async homeWeek(who: Who): Promise<{ rows: WeekRow[]; leadTimes: string[] }> {
    const twoDays = new Date(Date.now() - 2 * DAY);
    const [people, sent, held] = await Promise.all([
      this.team(who.orgId),
      this.repos.stats.sentEmails(who.orgId, { since: new Date(Date.now() - 8 * DAY), limit: 5000 }),
      this.repos.stats.leadTakenTimes(who.orgId, who.userId, twoDays),
    ]);
    const names = new Map(people.map((p) => [p.id, p.name]));
    return {
      rows: sent.flatMap((e) =>
        names.has(e.ownerId) ? [{ owner: e.ownerId, name: names.get(e.ownerId)!, t: e.sentAt.toISOString(), status: "sent" as const, lead: e.forLead }] : [],
      ),
      leadTimes: held.map((d) => d.toISOString()),
    };
  }
}

function toBoardTotals(owner: string, t: OwnerTotalsRecord | undefined): BoardTotals {
  if (!t) return emptyTotals(owner);
  return {
    owner,
    sent: t.sent,
    leadEmails: t.leadEmails,
    beforeSent: t.beforeSent,
    beforeLeadEmails: t.beforeLeadEmails,
    sent30: t.sent30,
    leadEmails30: t.leadEmails30,
    allSent: t.allSent,
    allLeadEmails: t.allLeadEmails,
  };
}
