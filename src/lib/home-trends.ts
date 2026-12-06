import { dayKey } from "@/lib/game";
import { GOAL_SEND } from "@/lib/goals";

export const PACE_WEEKS = 8;
export const USUAL_WEEKS = 4;

export type PaceWeek = {
  start: Date;
  label: string;
  current: boolean;
  total: number;
  byNow: number;
  inUsual: boolean;
};

export type Pace = {
  weeks: PaceWeek[];
  thisWeek: number;
  usual: number | null;
  usualWeeks: number;
  delta: number | null;
  pointLabel: string;
  weekday: string;
  any: boolean;
};

const mondayOf = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7));
const two = (n: number) => String(n).padStart(2, "0");

export function weeklyPace(
  times: string[],
  now: Date,
  opts: { olderSends: boolean },
): Pace {
  const monday = mondayOf(now);
  const dayIndex = (now.getDay() + 6) % 7;
  const sends = times
    .map((t) => new Date(t).getTime())
    .filter((t) => Number.isFinite(t));
  const first = sends.length ? Math.min(...sends) : null;

  const weeks: PaceWeek[] = [];
  let usualSum = 0;
  let usualWeeks = 0;
  for (let i = 0; i < PACE_WEEKS; i++) {
    const back = PACE_WEEKS - 1 - i;
    const start = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() - 7 * back,
    );
    const end = new Date(
      start.getFullYear(),
      start.getMonth(),
      start.getDate() + 7,
    ).getTime();
    const current = back === 0;
    const point = current
      ? end
      : new Date(
          start.getFullYear(),
          start.getMonth(),
          start.getDate() + dayIndex,
          now.getHours(),
          now.getMinutes(),
          now.getSeconds(),
          now.getMilliseconds(),
        ).getTime();
    let total = 0;
    let byNow = 0;
    for (const t of sends) {
      if (t < start.getTime() || t >= end) continue;
      total++;
      if (t <= point) byNow++;
    }
    const inUsual =
      back >= 1 &&
      back <= USUAL_WEEKS &&
      (opts.olderSends || (first !== null && first <= point));
    if (inUsual) {
      usualSum += byNow;
      usualWeeks++;
    }
    weeks.push({
      start,
      label: start.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
      }),
      current,
      total,
      byNow,
      inUsual,
    });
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

export function formatCount(n: number): string {
  return (Math.round(n * 10) / 10).toLocaleString("en-GB", {
    maximumFractionDigits: 1,
  });
}

export function formatDelta(n: number): string | null {
  const r = Math.round(n * 10) / 10;
  if (r === 0) return null;
  return `${r > 0 ? "+" : "−"}${formatCount(Math.abs(r))}`;
}

export const FOLLOW_THROUGH_DAYS = 60;

export type FollowThrough = {
  days: number;
  started: number;
  followedUp: [number, number, number];
  notYet: {
    drafted: number;
    due: number;
    upcoming: number;
    closed: number;
  };
};

export const GOAL_WEEKS = 6;

export type GoalDayState = "met" | "some" | "none" | "before" | "future";

export type GoalDay = {
  key: string;
  date: Date;
  sent: number;
  state: GoalDayState;
  today: boolean;
};

export type GoalDays = {
  weeks: GoalDay[][];
  goal: number;
  counted: number;
  met: number;
  some: number;
  bestRun: number;
  today: number | null;
};

export function goalDays(
  times: string[],
  now: Date,
  opts: { olderSends: boolean; goal?: number },
): GoalDays {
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
  const firstDay = first
    ? new Date(first.getFullYear(), first.getMonth(), first.getDate())
    : null;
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
      const date = new Date(
        monday.getFullYear(),
        monday.getMonth(),
        monday.getDate() - 7 * w + i,
      );
      const key = dayKey(date);
      const sent = perDay.get(key) ?? 0;
      const today = key === todayKey;
      let state: GoalDayState;
      if (date > todayStart) state = "future";
      else if (!opts.olderSends && (!firstDay || date < firstDay))
        state = "before";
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
  return {
    weeks,
    goal,
    counted,
    met,
    some,
    bestRun,
    today: weekend ? null : (perDay.get(todayKey) ?? 0),
  };
}
