import { HUES, hueFor, type Hue } from "@/lib/board";
import { POINTS_MAX, levelFor, movement, points, pointsForEmail, rank } from "@/lib/game";
import type { Board, BoardPerson, GameFacts } from "./game.service";

const DAY = 86_400_000;

export type LeaderboardRow = {
  id: string;
  name: string;
  hue: Hue;
  position: number;
  points: number;
  sent: number;
  /** Sent emails in the period that were for a lead from the lead list (leads contacted). */
  leadEmails: number;
  level: number;
  move: ReturnType<typeof movement>;
};

export type LeaderboardView = {
  people: BoardPerson[];
  rows: LeaderboardRow[];
  /** The "to pass" card. */
  pass: { title: string; text: string };
  /** My level (from all-time points), for the side cards. */
  myLevel: number;
  /**
   * Everyone tied at the top of each list is named, for the period shown. Null when nobody has any.
   * (The streak leader is worked out in the browser, from `times`.)
   */
  leaders: {
    /** Most emails sent. */
    sent: { who: BoardPerson[]; sent: number } | null;
    /** Most leads contacted: sent emails that were for a lead from the lead list. */
    leads: { who: BoardPerson[]; leadEmails: number } | null;
  };
  /** The facts behind the streaks, and send times for the streaks and the race (for the browser). */
  facts: Record<string, GameFacts>;
  times: Record<string, string[]>;
  race: { o: string; at: string; p: number }[];
  racePeople: { id: string; name: string; color: string }[];
  anyPoints: boolean;
  /** A brand-new organization: nobody has ever logged a sent email here. */
  fresh: boolean;
};

const first = (name: string) => name.split(" ")[0];
const person = (b: BoardPerson): BoardPerson => ({ id: b.id, name: b.name, admin: b.admin });

/** Everyone tied for the best value. */
function leadersOf<T>(list: T[], value: (t: T) => number, low = false): T[] {
  if (!list.length) return [];
  const best = low ? Math.min(...list.map(value)) : Math.max(...list.map(value));
  return list.filter((t) => value(t) === best);
}

/** The gap to the person just above, worked out from the real point values. */
function passCard(meId: string, ranked: { id: string; name: string; points: number }[]) {
  const mine = ranked.find((r) => r.id === meId);
  const perLeadEmail = POINTS_MAX;
  const above = mine ? ranked.filter((r) => r.points > mine.points).at(-1) : undefined;
  const below = mine ? ranked.find((r) => r.points < mine.points && r.points > 0) : undefined;
  const levelWith = mine ? ranked.some((r) => r.id !== meId && r.points === mine.points) : false;
  const need = above && mine ? above.points - mine.points + 1 : 0;
  const title = above ? `To pass ${first(above.name)}` : "Your place";
  let text: string;
  const emailsNeeded = Math.ceil(need / perLeadEmail);
  if (!mine || mine.points === 0) text = "Log an email to get on the board.";
  else if (above) text = `You need ${need} more ${need === 1 ? "point" : "points"}. That's about ${emailsNeeded} ${emailsNeeded === 1 ? "email" : "emails"} to leads from the lead list.`;
  else if (levelWith) text = "You're level with the leader. One more point puts you in front.";
  else if (below) text = `You're in front. Keep it up: ${mine.points - below.points} ${mine.points - below.points === 1 ? "point" : "points"} ahead of ${first(below.name)}.`;
  else text = "You're in front. Keep it up.";
  return { title, text };
}

/** Turns the raw board numbers into everything the leaderboard page shows. */
export function buildLeaderboardView(meId: string, board: Board, now: number): LeaderboardView {
  const { people, totals, recent } = board;
  const byOwner = new Map(totals.map((t) => [t.owner, t]));
  const base = people.map((p) => {
    const t = byOwner.get(p.id)!;
    return {
      ...t,
      id: p.id,
      name: p.name,
      admin: p.admin,
      points: points(t),
      beforePoints: points({ sent: t.beforeSent, leadEmails: t.beforeLeadEmails }),
      allPoints: points({ sent: t.allSent, leadEmails: t.allLeadEmails }),
    };
  });

  const ranked = rank(base);
  const beforeRank = new Map(rank(base.map((b) => ({ id: b.id, name: b.name, points: b.beforePoints }))).map((r) => [r.id, r]));
  const hue = new Map(people.map((p, i) => [p.id, hueFor(i)]));
  const rows: LeaderboardRow[] = ranked.map((r) => {
    const was = beforeRank.get(r.id)!;
    return {
      id: r.id,
      name: r.name,
      hue: hue.get(r.id)!,
      position: r.position,
      points: r.points,
      sent: r.sent,
      leadEmails: r.leadEmails,
      level: levelFor(r.allPoints).level,
      move: movement(r.position, was.points > 0 ? was.position : null, r.points),
    };
  });
  const mine = ranked.find((r) => r.id === meId);

  const mostSent = leadersOf(base.filter((b) => b.sent > 0), (b) => b.sent);
  const mostLeads = leadersOf(base.filter((b) => b.leadEmails > 0), (b) => b.leadEmails);

  const facts: Record<string, GameFacts> = Object.fromEntries(
    base.map((b) => [
      b.id,
      {
        sent: b.allSent,
        leadEmails: b.allLeadEmails,
      },
    ]),
  );
  const times: Record<string, string[]> = Object.fromEntries(people.map((p) => [p.id, [] as string[]]));
  const race: { o: string; at: string; p: number }[] = [];
  for (const e of recent) {
    if (!times[e.owner]) continue;
    const at = e.at.toISOString();
    times[e.owner].push(at);
    if (e.at.getTime() >= now - 30 * DAY) race.push({ o: e.owner, at, p: pointsForEmail("sent", e.forLead) });
  }

  return {
    people,
    rows,
    pass: passCard(meId, ranked),
    myLevel: levelFor(mine?.allPoints ?? 0).level,
    leaders: {
      sent: mostSent.length ? { who: mostSent.map(person), sent: mostSent[0].sent } : null,
      leads: mostLeads.length ? { who: mostLeads.map(person), leadEmails: mostLeads[0].leadEmails } : null,
    },
    facts,
    times,
    race,
    racePeople: people.map((p, i) => ({ id: p.id, name: p.name, color: `var(--a-${HUES[i % HUES.length]})` })),
    anyPoints: ranked.some((r) => r.points > 0),
    fresh: base.every((b) => b.allSent === 0),
  };
}
