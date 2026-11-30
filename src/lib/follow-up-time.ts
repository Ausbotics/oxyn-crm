/*
 * Follow-up reminders: the words and dates, with no database in sight (safe to use in the browser).
 * A reminder is stored as one moment: the start of the chosen day in the sender's own time zone.
 * It counts as "due" from then on, so a reminder for today shows as due all day.
 */
import { dayKey } from "@/lib/game";

/** What the Track pop-up needs to write the next email in a chain. */
export type FollowUpPick = {
  /** The email being followed up. */
  parentId: string;
  recipient: string;
  /** The step the new email will have (2 for the first follow-up). */
  step: number;
  /** First name, or the address when there is no name. */
  name: string;
  /** The subject of the email being followed up, used for the first line of the notes. */
  subject?: string | null;
};

/** One reminder that is due, as the Home list and the Leads page need it. */
export type DueItem = {
  id: string;
  email: string;
  name: string | null;
  subject: string | null;
  /** The reminder date (ISO text). */
  dueAt: string;
  /** This email's own place in its chain. */
  step: number;
};

export const CHOICES = [
  { key: "2d", label: "In 2 days", days: 2 },
  { key: "3d", label: "In 3 days", days: 3 },
  { key: "week", label: "In a week", days: 7 },
] as const;

export const SNOOZE_CHOICES = [
  { days: 1, label: "1 day" },
  { days: 3, label: "3 days" },
] as const;

/** Midnight at the start of the day `days` from today, in the viewer's own time zone, as ISO text. */
export function dayStartIso(days: number, now: Date = new Date()): string {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days).toISOString();
}

/** The start of a picked calendar day ("2026-12-03"), in the viewer's own time zone, as ISO text. Null if it isn't a date. */
export function pickedDayIso(value: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** 1st, 2nd, 3rd, 4th ... */
export function ordinal(n: number): string {
  const rest = n % 100;
  const suffix = rest >= 11 && rest <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
}

/** "due today", "2 days late", "due tomorrow", "due in 3 days" in the viewer's own days. */
export function dueWords(dueAt: string | Date, now: Date = new Date()): { text: string; late: boolean; today: boolean } {
  const due = new Date(dueAt);
  const a = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const days = Math.round((a - b) / 86_400_000);
  if (days === 0) return { text: "due today", late: false, today: true };
  if (days < 0) return { text: `${-days} ${days === -1 ? "day" : "days"} late`, late: true, today: false };
  if (days === 1) return { text: "due tomorrow", late: false, today: false };
  return { text: `due in ${days} days`, late: false, today: false };
}

/** Same calendar day in the viewer's time zone. */
export const sameDay = (a: string | Date, b: Date) => dayKey(new Date(a)) === dayKey(b);

/** The first line of a follow-up's notes. */
export const followUpLine = (f: FollowUpPick) => `Follow-up: ${f.subject?.trim() || "your last email"}\n\n`;
