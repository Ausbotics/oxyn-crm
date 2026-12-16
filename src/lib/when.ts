import { format, isSameYear, isToday, isYesterday } from "date-fns";

export function shortWhen(d: Date): string {
  const time = format(d, "HH:mm");
  if (isToday(d)) return `Today, ${time}`;
  if (isYesterday(d)) return `Yesterday, ${time}`;
  return `${format(d, isSameYear(d, new Date()) ? "d MMM" : "d MMM yyyy")}, ${time}`;
}

export function longWhen(d: Date): string {
  return `${format(d, "d MMM yyyy, HH:mm:ss")} (${offsetOf(d)})`;
}

export function zoneName(d: Date = new Date()): string {
  const name = new Intl.DateTimeFormat("en-US", { timeZoneName: "longGeneric" })
    .formatToParts(d)
    .find((p) => p.type === "timeZoneName")?.value;
  const offset = offsetOf(d);
  if (!name || /^GMT/.test(name))
    return offset === "UTC" ? "Coordinated Universal Time (UTC)" : offset;
  return `${name} (${offset})`;
}

function offsetOf(d: Date): string {
  const offset = format(d, "xxx");
  return offset === "+00:00" ? "UTC" : `UTC${offset}`;
}
