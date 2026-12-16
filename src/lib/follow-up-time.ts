import { dayKey } from "@/lib/game";

export type FollowUpPick = {
  parentId: string;
  recipient: string;
  step: number;
  name: string;
  subject?: string | null;
};

export type DueItem = {
  id: string;
  email: string;
  name: string | null;
  subject: string | null;
  dueAt: string;
  /** The last email sent in the chain: a follow-up goes after it. */
  parentId: string;
  step: number;
  /** A follow-up already written after it and not yet sent. */
  draftId: string | null;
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

export function dayStartIso(days: number, now: Date = new Date()): string {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + days).toISOString();
}

export function pickedDayIso(value: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function ordinal(n: number): string {
  const rest = n % 100;
  const suffix = rest >= 11 && rest <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
}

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

export const sameDay = (a: string | Date, b: Date) => dayKey(new Date(a)) === dayKey(b);

export const followUpLine = (f: FollowUpPick) => `Follow-up: ${f.subject?.trim() || "your last email"}\n\n`;
