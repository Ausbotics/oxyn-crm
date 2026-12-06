import type { LeadStage } from "@/domain/types";

export const DEAL_CURRENCY = "INR";
export const MAX_DEAL_VALUE = 2_000_000_000;

export function money(value: number): string {
  if (value >= 10_000_000) return `₹${(value / 10_000_000).toFixed(value % 10_000_000 === 0 ? 0 : 1)} Cr`;
  if (value >= 100_000) return `₹${(value / 100_000).toFixed(value % 100_000 === 0 ? 0 : 1)} L`;
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: DEAL_CURRENCY, maximumFractionDigits: 0 }).format(value);
}

export function readDealValue(raw: unknown): number | null | undefined {
  if (raw === null || raw === undefined || (typeof raw === "string" && raw.trim() === "")) return null;
  const n = typeof raw === "number" ? raw : Number(String(raw).replace(/[, ]/g, ""));
  if (!Number.isFinite(n) || n < 0 || n > MAX_DEAL_VALUE) return undefined;
  return Math.round(n);
}

export function readCloseOn(raw: unknown): string | null | undefined {
  if (raw === null || raw === undefined || (typeof raw === "string" && raw.trim() === "")) return null;
  if (typeof raw !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) return undefined;
  const d = new Date(`${raw.trim()}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== raw.trim() ? undefined : raw.trim();
}

export type Pipeline = {
  stages: Record<LeadStage, { count: number; value: number }>;
  won: { count: number; value: number };
};
