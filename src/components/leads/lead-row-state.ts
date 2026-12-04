import type { LeadRow } from "@/lib/leads";

/** A change the person just made, shown before the server answers. */
export type Change = { kind: "lock"; at: number } | { kind: "unlock" } | { kind: "delete" };

/** The row as it will look once the change is saved. The server refresh replaces it either way. */
export function withChange(r: LeadRow, change: Change | null, meId: string): LeadRow {
  if (change?.kind === "lock") {
    return { ...r, state: "held", heldBy: meId, heldByName: null, heldAt: new Date(change.at), emailId: null, contactedAt: null, followUp: null };
  }
  if (change?.kind === "unlock") {
    return { ...r, state: "open", heldBy: null, heldByName: null, heldAt: null, emailId: null, contactedAt: null, followUp: null };
  }
  return r;
}

/** The comma-separated tags as a clean list. */
export function splitTags(tags: string | null | undefined): string[] {
  return (tags ?? "")
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

/** "City, Country · Industry", leaving out whatever is missing. */
export function placeLine(r: Pick<LeadRow, "city" | "country" | "industry">): string {
  const place = [r.city, r.country].filter(Boolean).join(", ");
  return [place, r.industry].filter(Boolean).join(" · ");
}
