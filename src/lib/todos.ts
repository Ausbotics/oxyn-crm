import type { ReminderUnit } from "@/domain/types";
import { REMINDER_UNITS } from "@/domain/types";
import { dayKeyIn, startOfCalendarDayIn } from "@/lib/org-time";

export const TODO_MAX = 300;
export const REMINDER_MAX = 99;
/** Finished todos stay on the board this many days after their day. Unfinished ones stay until done or archived. */
export const DONE_DAYS_SHOWN = 7;

/** Positions are kept to three decimals, and within a range numeric(12,3) can hold. */
const POSITION_MAX = 1_000_000;
export function readPosition(x: unknown, y: unknown): { x: number; y: number } | null {
  if (typeof x !== "number" || typeof y !== "number") return null;
  if (!(Math.abs(x) <= POSITION_MAX && Math.abs(y) <= POSITION_MAX)) return null;
  return { x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000 };
}

export type ReminderPrefs = { enabled: boolean; every: number; unit: ReminderUnit };
export const DEFAULT_REMINDER: ReminderPrefs = { enabled: true, every: 1, unit: "days" };

const HOUR = 3_600_000;
/** Day, week and month reminders go out at this hour, in the organization's time zone. */
export const REMINDER_HOUR = 9;
/** A day-based reminder later than this had nothing to send at the time, so it waits for the next morning. */
const STALE_MS = 26 * HOUR;

export const isReminderUnit = (v: unknown): v is ReminderUnit => REMINDER_UNITS.includes(v as ReminderUnit);

export function isDay(v: string): boolean {
  if (!/^20\d\d-\d\d-\d\d$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Same date N months on, or that month's last day when it is shorter (31 Jan + 1 month = 28 Feb). */
export function addMonths(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}

const morningOf = (day: string, zone: string) => new Date(startOfCalendarDayIn(day, zone) + REMINDER_HOUR * HOUR);

/** When the next email goes out after one sent at `now`. */
export function nextReminderAt(now: Date, { every, unit }: Pick<ReminderPrefs, "every" | "unit">, zone: string): Date {
  // Counted from the start of the hour, so a scheduler that fires a little early or late never skips a turn.
  if (unit === "hours") return new Date(Math.floor(now.getTime() / HOUR) * HOUR + every * HOUR);
  const today = dayKeyIn(now.getTime(), zone);
  const day = unit === "months" ? addMonths(today, every) : addDays(today, every * (unit === "weeks" ? 7 : 1));
  return morningOf(day, zone);
}

/** The first email after switching reminders on or changing them: N hours from now, or the next morning. */
export function firstReminderAt(now: Date, prefs: Pick<ReminderPrefs, "every" | "unit">, zone: string): Date {
  if (prefs.unit === "hours") return nextReminderAt(now, prefs, zone);
  const today = dayKeyIn(now.getTime(), zone);
  const morning = morningOf(today, zone);
  return morning > now ? morning : morningOf(addDays(today, 1), zone);
}

export const isStale = (nextAt: Date, now: Date, unit: ReminderUnit): boolean =>
  unit !== "hours" && now.getTime() - nextAt.getTime() > STALE_MS;

/** "Today", "Tomorrow", "Yesterday" or "Wed 6 Jan" (with the year when it isn't this one). */
export function dayLabel(day: string, today: string): string {
  if (day === today) return "Today";
  if (day === addDays(today, 1)) return "Tomorrow";
  if (day === addDays(today, -1)) return "Yesterday";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(day.slice(0, 4) === today.slice(0, 4) ? {} : { year: "numeric" }),
  }).format(new Date(`${day}T00:00:00Z`));
}
