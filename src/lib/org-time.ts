/*
 * "Today" and "this week" in an organization's own time zone (for example "Asia/Kolkata").
 * Plain Intl maths, no library. Nothing here reads the database.
 */

type Parts = { y: number; m: number; d: number; weekday: number };

function partsIn(at: number, timeZone: string): Parts {
  const f = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric", weekday: "short" });
  const p = Object.fromEntries(f.formatToParts(new Date(at)).map((x) => [x.type, x.value]));
  return { y: Number(p.year), m: Number(p.month), d: Number(p.day), weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(p.weekday) };
}

/** How far the zone is ahead of UTC at a moment, in milliseconds. */
function offsetAt(at: number, timeZone: string): number {
  const f = new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
  const p = Object.fromEntries(f.formatToParts(new Date(at)).map((x) => [x.type, x.value]));
  return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second)) - Math.floor(at / 1000) * 1000;
}

/** The moment local midnight starts on a calendar day (month 1 to 12; the day may overflow, e.g. 0 or -3). */
function midnightOf(y: number, m: number, d: number, timeZone: string): number {
  const guess = Date.UTC(y, m - 1, d);
  const first = guess - offsetAt(guess, timeZone);
  return guess - offsetAt(first, timeZone);
}

/** Some zones are bad names in old data: fall back to UTC rather than throw. */
function safeZone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return timeZone;
  } catch {
    return "UTC";
  }
}

/** When the organization's day containing `at` began. */
export function startOfDayIn(at: number, timeZone: string): number {
  const z = safeZone(timeZone);
  const { y, m, d } = partsIn(at, z);
  return midnightOf(y, m, d, z);
}

/** When the organization's week (Monday to Sunday) containing `at` began. */
export function startOfWeekIn(at: number, timeZone: string): number {
  const z = safeZone(timeZone);
  const { y, m, d, weekday } = partsIn(at, z);
  return midnightOf(y, m, d - ((weekday + 6) % 7), z);
}

/** The Monday that starts the week, as "2026-11-23" in the organization's calendar. */
export function weekKeyIn(at: number, timeZone: string): string {
  const z = safeZone(timeZone);
  const { y, m, d, weekday } = partsIn(at, z);
  return new Date(Date.UTC(y, m - 1, d - ((weekday + 6) % 7))).toISOString().slice(0, 10);
}

/** The start of the day `n` days before the day containing `at`. */
export function startOfDayAgoIn(at: number, n: number, timeZone: string): number {
  const z = safeZone(timeZone);
  const { y, m, d } = partsIn(at, z);
  return midnightOf(y, m, d - n, z);
}

/** When the organization's calendar month containing `at` began. */
export function startOfMonthIn(at: number, timeZone: string): number {
  const z = safeZone(timeZone);
  const { y, m } = partsIn(at, z);
  return midnightOf(y, m, 1, z);
}

/** When a calendar day ("2026-12-31") begins in the organization's time zone. */
export function startOfCalendarDayIn(day: string, timeZone: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return midnightOf(y, m, d, safeZone(timeZone));
}
