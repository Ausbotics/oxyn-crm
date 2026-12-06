import { dayKey, pointsForEmail, type EmailOutcome } from "@/lib/game";

export type GoalKey = "send" | "lead" | "followup";
export type Goal = { key: GoalKey; label: string; have: number; need: number; done: boolean };

export const GOAL_SEND = 3;
export const GOAL_LEAD = 1;
export const GOAL_FOLLOW_UP = 1;

const isToday = (t: string | Date, today: Date) => dayKey(new Date(t)) === dayKey(today);

export function todaysGoals(
  input: {
    sentTimes: string[];
    leadTimes: string[];
    followUpTimes?: string[];
    followUpsDue?: number;
  },
  today: Date = new Date(),
): Goal[] {
  const make = (key: GoalKey, label: string, times: string[], need: number): Goal => {
    const have = Math.min(times.filter((t) => isToday(t, today)).length, need);
    return { key, label, have, need, done: have >= need };
  };
  const goals = [
    make("send", `Log ${GOAL_SEND} emails`, input.sentTimes, GOAL_SEND),
    make("lead", `Take ${GOAL_LEAD === 1 ? "1 lead" : `${GOAL_LEAD} leads`}`, input.leadTimes, GOAL_LEAD),
  ];
  const followUp = make("followup", "Follow up on time", input.followUpTimes ?? [], GOAL_FOLLOW_UP);
  if ((input.followUpsDue ?? 0) > 0 || followUp.have > 0) goals.push(followUp);
  return goals;
}

export function hoursLeftText(now: Date = new Date()): string {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const hours = Math.ceil((midnight.getTime() - now.getTime()) / 3_600_000);
  return hours <= 1 ? "Under an hour left" : `${hours} hours left`;
}

export type WeekRow = { owner: string; name: string; t: string; status: EmailOutcome; lead: boolean };

export type WeekDay = { key: string; date: Date; label: string };

export function lastSevenDays(today: Date = new Date()): WeekDay[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (6 - i));
    return { key: dayKey(date), date, label: date.toLocaleDateString("en-GB", { weekday: "short" }) };
  });
}

export type Standing = { id: string; name: string; total: number; perDay: number[] };

export function weekStandings(rows: WeekRow[], today: Date = new Date()): { days: WeekDay[]; standings: Standing[] } {
  const days = lastSevenDays(today);
  const index = new Map(days.map((d, i) => [d.key, i]));
  const by = new Map<string, Standing>();
  for (const r of rows) {
    const i = index.get(dayKey(new Date(r.t)));
    if (i === undefined) continue;
    const s = by.get(r.owner) ?? { id: r.owner, name: r.name, total: 0, perDay: Array(7).fill(0) };
    const p = pointsForEmail(r.status, r.lead);
    s.perDay[i] += p;
    s.total += p;
    by.set(r.owner, s);
  }
  const standings = [...by.values()].filter((s) => s.total > 0).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  return { days, standings };
}

export function weekRace(rows: WeekRow[], meId: string, today: Date = new Date()) {
  const { days, standings } = weekStandings(rows, today);
  const me = standings.find((s) => s.id === meId) ?? null;
  const position = me ? 1 + standings.filter((s) => s.total > me.total).length : null;
  const rival = standings.find((s) => s.id !== meId) ?? null;
  const ahead = me ? standings.filter((s) => s.total > me.total).at(-1) ?? null : standings[0] ?? null;
  return { days, me, position, rival, rivalIsFirst: position !== 1, ahead, of: standings.length };
}
