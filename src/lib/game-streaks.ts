export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function isWeekend(d: Date): boolean {
  return d.getDay() === 0 || d.getDay() === 6;
}

function prevWorkday(d: Date): Date {
  const p = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
  while (isWeekend(p)) p.setDate(p.getDate() - 1);
  return p;
}

export function sendDays(times: (string | Date)[]): Set<string> {
  return new Set(times.map((t) => dayKey(new Date(t))));
}

export function currentStreak(
  days: Set<string>,
  today: Date = new Date(),
): number {
  let d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  while (isWeekend(d)) d.setDate(d.getDate() - 1);
  if (!days.has(dayKey(d))) d = prevWorkday(d);
  let n = 0;
  while (days.has(dayKey(d))) {
    n++;
    d = prevWorkday(d);
  }
  return n;
}

export function bestStreak(
  days: Set<string>,
  span: number,
  today: Date = new Date(),
): number {
  let best = 0;
  let run = 0;
  for (let i = span - 1; i >= 0; i--) {
    const d = new Date(
      today.getFullYear(),
      today.getMonth(),
      today.getDate() - i,
    );
    if (isWeekend(d)) continue;
    run = days.has(dayKey(d)) ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
}

export function recentWorkdays(
  days: Set<string>,
  n: number,
  today: Date = new Date(),
): { key: string; date: Date; sent: boolean }[] {
  const out: { key: string; date: Date; sent: boolean }[] = [];
  let d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  while (isWeekend(d)) d.setDate(d.getDate() - 1);
  while (out.length < n) {
    out.unshift({ key: dayKey(d), date: d, sent: days.has(dayKey(d)) });
    d = prevWorkday(d);
  }
  return out;
}
