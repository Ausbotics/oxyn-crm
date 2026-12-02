/*
 * Home's trend cards: this week against your usual pace, how far you follow up, and your goal days.
 * Nothing here reads the database. Pace and goal days are worked out from the send times Home already
 * loads (the last 90 days); days and weeks are the viewer's own, so those run in the browser.
 * Opens, clicks and replies are not recorded by the app, so nothing here measures them.
 */
import { dayKey } from "@/lib/game";
import { GOAL_SEND } from "@/lib/goals";

// ---------- This week against your usual ----------

/** Weeks drawn on the pace chart: this one and the 7 before it (always inside the 90 days of send times). */
export const PACE_WEEKS = 8;
/** "Your usual" is the average of up to this many weeks before this one. */
export const USUAL_WEEKS = 4;

export type PaceWeek = {
  /** Monday 00:00 of the week, in the viewer's own time. */
  start: Date;
  /** "3 Nov": the Monday the week starts on. */
  label: string;
  current: boolean;
  /** Sent in the whole week (this week: sent so far). */
  total: number;
  /** Sent by the same weekday and time of day as now. This week: everything so far. */
  byNow: number;
  /** True when the week is part of "your usual" (one of the 4 before this one, once you had started). */
  inUsual: boolean;
};

export type Pace = {
  /** Oldest first; the last one is this week. */
  weeks: PaceWeek[];
  /** Sent so far this week. */
  thisWeek: number;
  /** Average sent by this point of the week, over `usualWeeks` weeks. Null when there is no earlier week to compare with. */
  usual: number | null;
  usualWeeks: number;
  /** thisWeek - usual, or null with no usual. */
  delta: number | null;
  /** "Wednesday 09:30": the point of the week being compared. */
  pointLabel: string;
  /** "Wednesday": the weekday part of it. */
  weekday: string;
  /** Anything sent in the 8 weeks shown. */
  any: boolean;
};

const mondayOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
const two = (n: number) => String(n).padStart(2, "0");

/**
 * Emails sent each week for the last 8 weeks, and this week so far against your usual by this point of a week.
 * "By this point" means the same weekday and time of day, so a Wednesday morning is compared with the
 * other Wednesday mornings, not with whole weeks.
 *
 * Weeks before you started sending are left out of "your usual" (so a new person isn't compared with
 * empty weeks). `olderSends` is true when you have sends from before the 90 days of `times`: then every week counts.
 */
export function weeklyPace(times: string[], now: Date, opts: { olderSends: boolean }): Pace {
  const monday = mondayOf(now);
  const dayIndex = (now.getDay() + 6) % 7;
  const sends = times.map((t) => new Date(t).getTime()).filter((t) => Number.isFinite(t));
  const first = sends.length ? Math.min(...sends) : null;

  const weeks: PaceWeek[] = [];
  let usualSum = 0;
  let usualWeeks = 0;
  for (let i = 0; i < PACE_WEEKS; i++) {
    const back = PACE_WEEKS - 1 - i;
    const start = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7 * back);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7).getTime();
    const current = back === 0;
    // The same weekday and time of day as now, in that week (local time, so a clock change doesn't shift it).
    const point = current
      ? end
      : new Date(start.getFullYear(), start.getMonth(), start.getDate() + dayIndex, now.getHours(), now.getMinutes(), now.getSeconds(), now.getMilliseconds()).getTime();
    let total = 0;
    let byNow = 0;
    for (const t of sends) {
      if (t < start.getTime() || t >= end) continue;
      total++;
      if (t <= point) byNow++;
    }
    // A week counts toward "your usual" when it is one of the 4 before this one and you had started by that point of it.
    const inUsual = back >= 1 && back <= USUAL_WEEKS && (opts.olderSends || (first !== null && first <= point));
    if (inUsual) {
      usualSum += byNow;
      usualWeeks++;
    }
    weeks.push({ start, label: start.toLocaleDateString("en-GB", { day: "numeric", month: "short" }), current, total, byNow, inUsual });
  }

  const thisWeek = weeks[weeks.length - 1].total;
  const usual = usualWeeks ? usualSum / usualWeeks : null;
  const weekday = now.toLocaleDateString("en-GB", { weekday: "long" });
  return {
    weeks,
    thisWeek,
    usual,
    usualWeeks,
    delta: usual === null ? null : thisWeek - usual,
    pointLabel: `${weekday} ${two(now.getHours())}:${two(now.getMinutes())}`,
    weekday,
    any: weeks.some((w) => w.total > 0),
  };
}

/** A count that may be an average: at most one decimal, "4", "4.5". */
export function formatCount(n: number): string {
  return (Math.round(n * 10) / 10).toLocaleString("en-GB", { maximumFractionDigits: 1 });
}

/** A difference with its sign, "+1.5" or "−2" (a real minus sign), or null when it rounds to nothing. */
export function formatDelta(n: number): string | null {
  const r = Math.round(n * 10) / 10;
  if (r === 0) return null;
  return `${r > 0 ? "+" : "−"}${formatCount(Math.abs(r))}`;
}

// ---------- How far you follow up ----------

/** How many days back the follow-through card looks (by when the first email of a chain was sent). */
export const FOLLOW_THROUGH_DAYS = 60;

/**
 * One person's chains (a first email and its follow-ups) whose first email was sent in the last
 * FOLLOW_THROUGH_DAYS days. Built on the server (FollowUpService.followThrough); the Home card draws it.
 */
export type FollowThrough = {
  days: number;
  /** First emails sent in the window. */
  started: number;
  /** Chains with at least a 1st, a 2nd and a 3rd follow-up marked sent. Each is part of the one before. */
  followedUp: [number, number, number];
  /** First emails with no follow-up sent yet, by where they stand now. Together they are started - followedUp[0]. */
  notYet: {
    /** A follow-up is written but not marked sent yet. */
    drafted: number;
    /** The reminder date has come. */
    due: number;
    /** A reminder is set for a later day. */
    upcoming: number;
    /** No reminder, or it was marked done ("no follow-up needed"). */
    closed: number;
  };
};

// ---------- Goal days ----------

/** Weeks of working days on the goal-days card: this one and the 5 before it. */
export const GOAL_WEEKS = 6;

export type GoalDayState =
  /** Sent at least the daily goal. */
  | "met"
  /** Sent something, but less than the goal. */
  | "some"
  /** Sent nothing. */
  | "none"
  /** Before you started sending: not counted. */
  | "before"
  /** Later this week: not counted. */
  | "future";

export type GoalDay = { key: string; date: Date; sent: number; state: GoalDayState; today: boolean };

export type GoalDays = {
  /** Oldest week first; each week is Monday to Friday. */
  weeks: GoalDay[][];
  goal: number;
  /** Working days before today (and after you started) that are counted. */
  counted: number;
  /** Of those, the days the goal was met, and the days something (but less) was sent. */
  met: number;
  some: number;
  /** The most counted days in a row with the goal met (today included when it is already met). */
  bestRun: number;
  /** Sent today so far, or null on a weekend. */
  today: number | null;
};

/**
 * Your working days (Monday to Friday) for the last 6 weeks, each marked by whether you sent the daily goal.
 * Weekends are left out, as with the streak. Today isn't counted in the totals because it isn't over yet.
 * `olderSends`: as in weeklyPace (days before your first send are "before" unless you sent earlier than the 90 days).
 */
export function goalDays(times: string[], now: Date, opts: { olderSends: boolean; goal?: number }): GoalDays {
  const goal = opts.goal ?? GOAL_SEND;
  const perDay = new Map<string, number>();
  let first: Date | null = null;
  for (const t of times) {
    const d = new Date(t);
    if (!Number.isFinite(d.getTime())) continue;
    perDay.set(dayKey(d), (perDay.get(dayKey(d)) ?? 0) + 1);
    if (!first || d < first) first = d;
  }
  const todayKey = dayKey(now);
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const firstDay = first ? new Date(first.getFullYear(), first.getMonth(), first.getDate()) : null;
  const monday = mondayOf(now);

  const weeks: GoalDay[][] = [];
  let counted = 0;
  let met = 0;
  let some = 0;
  let run = 0;
  let bestRun = 0;
  for (let w = GOAL_WEEKS - 1; w >= 0; w--) {
    const week: GoalDay[] = [];
    for (let i = 0; i < 5; i++) {
      const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() - 7 * w + i);
      const key = dayKey(date);
      const sent = perDay.get(key) ?? 0;
      const today = key === todayKey;
      let state: GoalDayState;
      if (date > todayStart) state = "future";
      else if (!opts.olderSends && (!firstDay || date < firstDay)) state = "before";
      else state = sent >= goal ? "met" : sent > 0 ? "some" : "none";
      week.push({ key, date, sent, state, today });

      if (state === "future" || state === "before") continue;
      if (state === "met") bestRun = Math.max(bestRun, ++run);
      else if (!today) run = 0;
      if (today) continue;
      counted++;
      if (state === "met") met++;
      else if (state === "some") some++;
    }
    weeks.push(week);
  }
  const weekend = now.getDay() === 0 || now.getDay() === 6;
  return { weeks, goal, counted, met, some, bestRun, today: weekend ? null : (perDay.get(todayKey) ?? 0) };
}
