import type { EmailOutcome } from "@/lib/game";
import { FOLLOW_UP_ORDER, type FollowUpOutcome } from "@/lib/insights-analysis";

type Status = EmailOutcome;

export const OUTCOME = {
  sent: { label: "Sent", color: "color-mix(in oklab, var(--g-blue) 32%, var(--g-blue-wash))" },
  lead: { label: "To a lead", color: "var(--g-blue)" },
  draft: { label: "Not sent yet", color: "var(--m-draft)" },
} as const;
export type OutcomeKey = keyof typeof OUTCOME;

export const STATUS_OUTCOME: Record<Status, OutcomeKey> = {
  sent: "sent",
  draft: "draft",
};

export const FOLLOW_UP: Record<FollowUpOutcome, { label: string; color: string }> = {
  onTime: { label: "Sent on time", color: "var(--g-blue)" },
  late: { label: "Sent late", color: "color-mix(in oklab, var(--g-blue) 70%, var(--g-blue-wash))" },
  waiting: { label: "Not followed up", color: "color-mix(in oklab, var(--g-blue) 45%, var(--g-blue-wash))" },
  closed: { label: "Closed without one", color: "var(--m-waiting)" },
};

export const SERIES = [
  "var(--series-1)",
  "var(--series-2)",
  "var(--series-3)",
  "var(--series-4)",
  "var(--series-5)",
  "var(--series-6)",
  "var(--series-7)",
  "var(--series-8)",
] as const;
export const SERIES_OTHER = "var(--series-other)";

export type Slice = { key: string; label: string; value: number; color: string };

export function withSeriesColors(rows: { label: string; value: number }[], keep: number = SERIES.length, otherLabel = "Other"): Slice[] {
  const top = rows.slice(0, Math.min(keep, SERIES.length));
  const rest = rows.slice(top.length).reduce((n, r) => n + r.value, 0);
  const out: Slice[] = top.map((r, i) => ({ key: r.label, label: r.label, value: r.value, color: SERIES[i] }));
  if (rest > 0) out.push({ key: "__other", label: otherLabel, value: rest, color: SERIES_OTHER });
  return out;
}

export function followUpSlices(t: { onTime: number; late: number; waiting: number; closed: number }): Slice[] {
  return FOLLOW_UP_ORDER.map((k) => ({ key: k, label: FOLLOW_UP[k].label, value: t[k], color: FOLLOW_UP[k].color }));
}

export function pct(part: number, whole: number): string {
  if (!whole) return "—";
  const p = (part / whole) * 100;
  if (p > 0 && p < 1) return "<1%";
  return `${Math.round(p)}%`;
}
