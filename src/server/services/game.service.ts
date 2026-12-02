import "server-only";
import type { Repositories } from "@/server/repositories";
import type { MemberRecord } from "@/server/repositories/contracts/core";
import type { SentEmailRecord } from "@/server/repositories/contracts/stats";
import { levelFor, points, rank, type Level, type StampFacts } from "@/lib/game";
import type { WeekRow } from "@/lib/goals";
import { startOfDayAgoIn, startOfWeekIn, weekKeyIn } from "@/lib/org-time";
import type { Ctx } from "./base";
import { buildLeaderboardView, type LeaderboardView } from "./leaderboard-view";

export type { LeaderboardView } from "./leaderboard-view";

const DAY = 86_400_000;

/** Who is asking. The game only needs the person and the organization they are looking at. */
export type Who = Pick<Ctx, "userId" | "orgId">;

/** What the server knows about a person's stamps; the browser adds the streaks (they depend on the viewer's own days). */
export type GameFacts = Omit<StampFacts, "bestStreak90">;

/** One person's game in one organization, as the server knows it. Streaks are finished in the browser. */
export type GameState = {
  /** All-time points in this organization. */
  total: number;
  level: Level;
  /** Everything the stamps look at except the streak. */
  facts: GameFacts;
  /** When each email of the last 90 days was sent (ISO text), for the streak. */
  times: string[];
};

/** What the live celebrations need from the server, beyond the game state. */
export type LiveState = {
  /** The organization these numbers belong to: celebrations remember what they showed per organization. */
  orgId: string;
  /** Your place over the last 7 days (the same window as Home's race), or null with no points yet. */
  position: number | null;
  /** The Monday that started this week ("2026-11-23"): the medal is shown once per week. */
  weekKey: string;
  /** Your place last Monday-to-Sunday week when it was 1 to 3, otherwise null. */
  lastWeekPlace: 1 | 2 | 3 | null;
  /** When you took a lead, last 2 days (for today's goals). */
  leadTimes: string[];
};

/** `position` is null when the person is not on the board (not an active member), rather than pretending they came last. */
export type BoardPlace = { position: number | null; of: number; points: number; toNext: number | null };

/** A person on the board: an active member of the organization. */
export type BoardPerson = { id: string; name: string; admin: boolean };

/** One person's numbers for the leaderboard: this period, the period before, the last 30 days and all time. */
export type BoardTotals = {
  owner: string;
  sent: number;
  /** Sent emails that were for a lead from the lead list (leads contacted). */
  leadEmails: number;
  beforeSent: number;
  beforeLeadEmails: number;
  sent30: number;
  leadEmails30: number;
  allSent: number;
  allLeadEmails: number;
};

export type Board = {
  /** Active members, sorted by name (so each keeps their colour). */
  people: BoardPerson[];
  /** One row per person in `people`, zeros for people with nothing sent. */
  totals: BoardTotals[];
  /** Every sent email of the last 90 days by people on the board, for streaks and the race. */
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

/**
 * Points, levels, streak facts, leagues, the leaderboard and the live celebrations, for one organization.
 * The team is always the organization's active members, and only emails of that organization count,
 * so every organization has its own competition.
 */
export class GameService {
  constructor(private readonly repos: Repositories) {}

  /** The active team, sorted by name. */
  private async team(orgId: string): Promise<BoardPerson[]> {
    const members = await this.repos.members.listActive(orgId);
    return members.map((m) => ({ id: m.userId, name: m.name, admin: isAdmin(m) })).sort(byName);
  }

  /** A person's points, level, stamp facts and recent send times, from their emails in this organization. */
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

  /** The race place, last week's medal and today's lead times. No writes. */
  async live(who: Who): Promise<LiveState> {
    const now = new Date();
    // Days and weeks follow the organization's own clock, not UTC.
    const zone = (await this.repos.organizations.findById(who.orgId))?.timezone ?? "UTC";
    const weekStart = new Date(startOfDayAgoIn(now.getTime(), 6, zone));
    const monday = new Date(startOfWeekIn(now.getTime(), zone));
    const lastMonday = new Date(startOfDayAgoIn(monday.getTime() + 12 * 3_600_000, 7, zone));
    const twoDays = new Date(now.getTime() - 2 * DAY);

    const [team, week, last, held] = await Promise.all([
      this.team(who.orgId),
      this.repos.stats.countsByOwner(who.orgId, weekStart),
      this.repos.stats.countsByOwner(who.orgId, lastMonday, monday),
      this.repos.stats.leadTakenTimes(who.orgId, who.userId, twoDays),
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
    };
  }

  /** Where a person stands on the leaderboard's default view (the last 30 days). */
  async boardPlace(who: Who): Promise<BoardPlace> {
    const [team, counts] = await Promise.all([this.team(who.orgId), this.repos.stats.countsByOwner(who.orgId, new Date(Date.now() - 30 * DAY))]);
    const by = new Map(counts.map((c) => [c.ownerId, c]));
    const ranked = rank(team.map((p) => ({ id: p.id, name: p.name, points: points(by.get(p.id) ?? { sent: 0, leadEmails: 0 }) })));
    const mine = ranked.find((r) => r.id === who.userId);
    // Points needed to move up one place (null when first or not on the board).
    const above = mine && mine.points > 0 ? ranked.filter((r) => r.points > mine.points).at(-1) : undefined;
    return { position: mine?.position ?? null, of: ranked.length, points: mine?.points ?? 0, toNext: above && mine ? above.points - mine.points : null };
  }

  /**
   * Everyone's numbers for the leaderboard: the period from `since`, the period before it (from `before`),
   * the last 30 days and all time. Only active members, only this organization's emails.
   */
  async board(who: Who, window: { since: Date; before: Date; now: number }): Promise<Board> {
    const [people, rows] = await Promise.all([this.team(who.orgId), this.repos.stats.sentEmails(who.orgId, { limit: 100000 })]);
    const onBoard = new Set(people.map((p) => p.id));
    const { totals, recent } = addUp(
      rows.filter((r) => onBoard.has(r.ownerId)),
      window,
    );
    return { people, totals: people.map((p) => totals.get(p.id) ?? emptyTotals(p.id)), recent };
  }

  /**
   * Everything the leaderboard page shows for one period (`days` null = all time): the ranking, the "to pass"
   * card, the leaders strip and the facts for the browser.
   */
  async leaderboardView(who: Who, period: { days: number | null }, now: number = Date.now()): Promise<LeaderboardView> {
    const since = period.days ? new Date(now - period.days * DAY) : new Date(0);
    const before = period.days ? new Date(now - 2 * period.days * DAY) : new Date(0);
    return buildLeaderboardView(who.userId, await this.board(who, { since, before, now }), now);
  }

  /**
   * Home's week: every active member's sent emails from the last 8 days (a day of slack for time zones),
   * plus the leads you took in the last 2 days. The browser picks out "today".
   */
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

/** Adds up sent emails into per-person totals for the leaderboard's windows. */
function addUp(rows: SentEmailRecord[], { since, before, now }: { since: Date; before: Date; now: number }) {
  const since30 = now - 30 * DAY;
  const since90 = now - 90 * DAY;
  const totals = new Map<string, BoardTotals>();
  const recent: Board["recent"] = [];
  for (const e of rows) {
    const t = totals.get(e.ownerId) ?? emptyTotals(e.ownerId);
    totals.set(e.ownerId, t);
    const at = e.sentAt.getTime();
    const lead = e.forLead;
    t.allSent++;
    if (lead) t.allLeadEmails++;
    if (at >= since30) {
      t.sent30++;
      if (lead) t.leadEmails30++;
    }
    if (at >= since.getTime()) {
      t.sent++;
      if (lead) t.leadEmails++;
    } else if (at >= before.getTime()) {
      t.beforeSent++;
      if (lead) t.beforeLeadEmails++;
    }
    if (at >= since90) recent.push({ owner: e.ownerId, at: e.sentAt, forLead: lead });
  }
  return { totals, recent };
}
