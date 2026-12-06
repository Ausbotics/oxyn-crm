import type { LeadRow } from "@/lib/leads";

export type Change = { kind: "lock"; at: number } | { kind: "unlock" } | { kind: "delete" };

export function withChange(r: LeadRow, change: Change | null, meId: string): LeadRow {
  if (change?.kind === "lock") {
    return { ...r, state: "held", heldBy: meId, heldByName: null, heldAt: new Date(change.at), emailId: null, contactedAt: null, followUp: null };
  }
  if (change?.kind === "unlock") {
    return { ...r, state: "open", heldBy: null, heldByName: null, heldAt: null, emailId: null, contactedAt: null, followUp: null };
  }
  return r;
}

export function splitTags(tags: string | null | undefined): string[] {
  return (tags ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

export function placeLine(r: Pick<LeadRow, "city" | "country" | "industry">): string {
  const place = [r.city, r.country].filter(Boolean).join(", ");
  return [place, r.industry].filter(Boolean).join(" · ");
}
