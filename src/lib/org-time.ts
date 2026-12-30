type Parts = { y: number; m: number; d: number; weekday: number };

function partsIn(at: number, timeZone: string): Parts {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    weekday: "short",
  });
  const p = Object.fromEntries(
    f.formatToParts(new Date(at)).map((x) => [x.type, x.value]),
  );
  return {
    y: Number(p.year),
    m: Number(p.month),
    d: Number(p.day),
    weekday: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
      p.weekday,
    ),
  };
}

function offsetAt(at: number, timeZone: string): number {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  });
  const p = Object.fromEntries(
    f.formatToParts(new Date(at)).map((x) => [x.type, x.value]),
  );
  return (
    Date.UTC(
      Number(p.year),
      Number(p.month) - 1,
      Number(p.day),
      Number(p.hour),
      Number(p.minute),
      Number(p.second),
    ) -
    Math.floor(at / 1000) * 1000
  );
}

function midnightOf(y: number, m: number, d: number, timeZone: string): number {
  const guess = Date.UTC(y, m - 1, d);
  const first = guess - offsetAt(guess, timeZone);
  return guess - offsetAt(first, timeZone);
}

function safeZone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return timeZone;
  } catch {
    return "UTC";
  }
}

export function startOfDayIn(at: number, timeZone: string): number {
  const z = safeZone(timeZone);
  const { y, m, d } = partsIn(at, z);
  return midnightOf(y, m, d, z);
}

export function startOfWeekIn(at: number, timeZone: string): number {
  const z = safeZone(timeZone);
  const { y, m, d, weekday } = partsIn(at, z);
  return midnightOf(y, m, d - ((weekday + 6) % 7), z);
}

export function weekKeyIn(at: number, timeZone: string): string {
  const z = safeZone(timeZone);
  const { y, m, d, weekday } = partsIn(at, z);
  return new Date(Date.UTC(y, m - 1, d - ((weekday + 6) % 7)))
    .toISOString()
    .slice(0, 10);
}

export function startOfDayAgoIn(
  at: number,
  n: number,
  timeZone: string,
): number {
  const z = safeZone(timeZone);
  const { y, m, d } = partsIn(at, z);
  return midnightOf(y, m, d - n, z);
}

export function startOfMonthIn(at: number, timeZone: string): number {
  const z = safeZone(timeZone);
  const { y, m } = partsIn(at, z);
  return midnightOf(y, m, 1, z);
}

export function startOfCalendarDayIn(day: string, timeZone: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return midnightOf(y, m, d, safeZone(timeZone));
}

/** The calendar day (YYYY-MM-DD) it is at `at` in a time zone. */
export function dayKeyIn(at: number, timeZone: string): string {
  const { y, m, d } = partsIn(at, safeZone(timeZone));
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
}
