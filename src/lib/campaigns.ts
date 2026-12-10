import { CHANNEL_LABEL, INTERACTION_CHANNELS, type InteractionChannel } from "./interactions";

export const CAMPAIGN_KINDS = ["email", ...INTERACTION_CHANNELS] as const;
export type CampaignKind = (typeof CAMPAIGN_KINDS)[number];
export const KIND_LABEL: Record<CampaignKind, string> = { email: "Emails", ...(Object.fromEntries(INTERACTION_CHANNELS.map((c) => [c, CHANNEL_LABEL[c as InteractionChannel]])) as Record<InteractionChannel, string>) };
export const isCampaignKind = (v: unknown): v is CampaignKind => typeof v === "string" && (CAMPAIGN_KINDS as readonly string[]).includes(v);

export const MAX_CAMPAIGNS_SHOWN = 20;
export const MAX_CAMPAIGN_DAYS = 366;
export const MAX_TARGET = 100_000;

export type CampaignInput = { name: string; tag: string | null; startsOn: string; endsOn: string; targets: { kind: CampaignKind; target: number }[] };
export type CampaignRecord = CampaignInput & { id: string; createdBy: string | null; createdAt: Date; archivedAt: Date | null };

export type CampaignCounts = { byKind: Partial<Record<CampaignKind, number>>; byPerson: { userId: string; kind: CampaignKind; n: number }[] };

export type CampaignProgress = {
  campaign: CampaignRecord;
  state: "upcoming" | "running" | "ended";
  daysLeft: number;
  targets: { kind: CampaignKind; label: string; target: number; done: number; pct: number }[];
  people: { userId: string; name: string; total: number; counts: Partial<Record<CampaignKind, number>> }[];
  metrics?: MetricSummary[];
};

export const MAX_METRICS = 10;
export const MAX_FIELDS = 20;
export const MAX_METRIC_VALUE = 100_000_000;
export type CampaignMetricEntry = { day: string; value: number };
export type CampaignMetric = { id: string; name: string; unit: string | null; baseline: number | null; target: number | null; entries: CampaignMetricEntry[] };
export type CampaignField = { id: string; label: string; value: string };
export type MetricSummary = {
  metric: CampaignMetric;
  latest: number | null; latestDay: string | null;
  today: number | null;
  changeToday: number | null;
  growth: number | null; growthPct: number | null;
  perDay: number | null;
  targetPct: number | null;
  history: { day: string; value: number; change: number | null }[];
};
export type MyTarget = { kind: CampaignKind; label: string; target: number; done: number; pct: number };
export type CampaignDetail = CampaignProgress & { metrics: MetricSummary[]; fields: CampaignField[]; myTargets: MyTarget[]; today: string };

const day = (v: unknown): string | null => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.trim()) && !Number.isNaN(new Date(`${v.trim()}T00:00:00Z`).getTime()) ? v.trim() : null);

export function cleanCampaign(raw: { name?: unknown; tag?: unknown; startsOn?: unknown; endsOn?: unknown; targets?: Record<string, unknown> }): { ok: true; value: CampaignInput } | { ok: false; error: string } {
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name) return { ok: false, error: "Give the campaign a name." };
  if (name.length > 80) return { ok: false, error: "Keep the name under 80 characters." };
  const tag = typeof raw.tag === "string" && raw.tag.trim() ? raw.tag.trim().slice(0, 60) : null;
  const startsOn = day(raw.startsOn);
  const endsOn = day(raw.endsOn);
  if (!startsOn || !endsOn) return { ok: false, error: "Pick a start and an end day." };
  const span = (Date.parse(endsOn) - Date.parse(startsOn)) / 86_400_000;
  if (span < 0) return { ok: false, error: "The end day can't be before the start day." };
  if (span + 1 > MAX_CAMPAIGN_DAYS) return { ok: false, error: "A campaign can run for up to a year." };
  const targets: CampaignInput["targets"] = [];
  for (const [kind, v] of Object.entries(raw.targets ?? {})) {
    if (!isCampaignKind(kind) || v === "" || v === null || v === undefined) continue;
    const n = Math.round(Number(v));
    if (!Number.isFinite(n) || n < 0 || n > MAX_TARGET) return { ok: false, error: `The ${KIND_LABEL[kind].toLowerCase()} target should be a number up to ${MAX_TARGET.toLocaleString("en")}.` };
    if (n > 0) targets.push({ kind, target: n });
  }
  if (targets.length === 0) return { ok: false, error: "Set a target for at least one kind of activity." };
  return { ok: true, value: { name, tag, startsOn, endsOn, targets } };
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const count = (v: unknown): number | null | "bad" => {
  if (v === "" || v === null || v === undefined) return null;
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n >= 0 && n <= MAX_METRIC_VALUE ? n : "bad";
};

export function summarizeMetric(m: CampaignMetric, today: string): MetricSummary {
  const e = [...m.entries].sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
  const last = e[e.length - 1];
  const first = e[0];
  const start = m.baseline ?? first?.value ?? null;
  const latest = last?.value ?? null;
  const prev = e.length > 1 ? e[e.length - 2].value : m.baseline;
  const growth = latest !== null && start !== null ? latest - start : null;
  const days = first && last ? (Date.parse(last.day) - Date.parse(first.day)) / 86_400_000 : 0;
  let targetPct: number | null = null;
  if (m.target !== null && latest !== null && start !== null) targetPct = m.target === start ? (latest >= m.target ? 100 : 0) : Math.max(0, Math.min(100, Math.round(((latest - start) / (m.target - start)) * 100)));
  return {
    metric: { ...m, entries: e },
    latest, latestDay: last?.day ?? null,
    today: last && last.day === today ? last.value : null,
    changeToday: latest !== null && prev !== null && prev !== undefined ? latest - prev : null,
    growth,
    growthPct: growth !== null && start ? round1((growth / start) * 100) : null,
    perDay: e.length >= 2 && days > 0 ? round1((last.value - first.value) / days) : null,
    targetPct,
    history: e.slice(-60).reverse().map((x, i, a) => {
      const before = a[i + 1]?.value ?? (x === first ? m.baseline : null);
      return { day: x.day, value: x.value, change: before === null || before === undefined ? null : x.value - before };
    }),
  };
}

export function cleanMetric(raw: { name?: unknown; unit?: unknown; baseline?: unknown; target?: unknown }): { ok: true; value: { name: string; unit: string | null; baseline: number | null; target: number | null } } | { ok: false; error: string } {
  const name = typeof raw.name === "string" ? raw.name.trim() : "";
  if (!name) return { ok: false, error: "Give the tracker a name, like \"LinkedIn followers\"." };
  if (name.length > 60) return { ok: false, error: "Keep the tracker name under 60 characters." };
  const unit = typeof raw.unit === "string" && raw.unit.trim() ? raw.unit.trim().slice(0, 20) : null;
  const baseline = count(raw.baseline);
  const target = count(raw.target);
  if (baseline === "bad" || target === "bad") return { ok: false, error: `Starting count and target should be whole numbers up to ${MAX_METRIC_VALUE.toLocaleString("en")}.` };
  return { ok: true, value: { name, unit, baseline, target } };
}

export function cleanField(raw: { label?: unknown; value?: unknown }): { ok: true; value: { label: string; value: string } } | { ok: false; error: string } {
  const label = typeof raw.label === "string" ? raw.label.trim() : "";
  if (!label) return { ok: false, error: "Give the field a label, like \"Enquiry source\"." };
  if (label.length > 60) return { ok: false, error: "Keep the label under 60 characters." };
  const value = typeof raw.value === "string" ? raw.value.trim() : "";
  if (value.length > 500) return { ok: false, error: "Keep the value under 500 characters." };
  return { ok: true, value: { label, value } };
}

export function cleanEntry(raw: { day?: unknown; value?: unknown }, today: string): { ok: true; value: { day: string; value: number } } | { ok: false; error: string } {
  const d = raw.day === "" || raw.day === null || raw.day === undefined ? today : day(raw.day);
  if (!d) return { ok: false, error: "Pick a valid day." };
  if (d > today) return { ok: false, error: "You can't log a count for a day that hasn't happened yet." };
  const n = count(raw.value);
  if (n === null || n === "bad") return { ok: false, error: `Enter the count as a whole number up to ${MAX_METRIC_VALUE.toLocaleString("en")}.` };
  return { ok: true, value: { day: d, value: n } };
}
