/**
 * Campaigns: a push over some days with a target for each kind of activity (emails, LinkedIn messages, calls, ...).
 * Plain code, shared by the page, the server and the phone connector.
 */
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

/** What was done in the campaign's days: per kind in all, and per person and kind. */
export type CampaignCounts = { byKind: Partial<Record<CampaignKind, number>>; byPerson: { userId: string; kind: CampaignKind; n: number }[] };

export type CampaignProgress = {
  campaign: CampaignRecord;
  state: "upcoming" | "running" | "ended";
  daysLeft: number;
  targets: { kind: CampaignKind; label: string; target: number; done: number; pct: number }[];
  people: { userId: string; name: string; total: number; counts: Partial<Record<CampaignKind, number>> }[];
};

const day = (v: unknown): string | null => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.trim()) && !Number.isNaN(new Date(`${v.trim()}T00:00:00Z`).getTime()) ? v.trim() : null);

/** A campaign as typed, checked. Returns plain words when it isn't usable. */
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
