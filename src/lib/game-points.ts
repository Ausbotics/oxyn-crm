/* Points, ranking and movement. See game.ts for the whole set. Nothing here reads the database. */

// ---------- Points ----------

/** Every email logged and marked sent. */
export const POINTS_SENT = 1;
/** Added when that email was for a lead from the shared lead list. */
export const POINTS_LEAD = 2;
/** The most one email can earn. */
export const POINTS_MAX = POINTS_SENT + POINTS_LEAD;

/** "1 point for each email you log, and 2 more when it's to a lead from the lead list." */
export const POINTS_RULE = `${POINTS_SENT} point for each email you log, and ${POINTS_LEAD} more when it's to a lead from the lead list.`;

export type EmailOutcome = "draft" | "sent";

/** Points one email earned: 0 if not sent yet, 1 sent, 3 sent to a lead from the lead list. */
export function pointsForEmail(status: EmailOutcome, forLead: boolean): number {
  if (status === "draft") return 0;
  return forLead ? POINTS_SENT + POINTS_LEAD : POINTS_SENT;
}

/** Points from totals. `leadEmails` counts sent emails that were for a lead from the lead list. */
export function points(t: { sent: number; leadEmails: number }): number {
  return t.sent * POINTS_SENT + t.leadEmails * POINTS_LEAD;
}

// ---------- Ranking ----------

/**
 * Positions with ties shared: 40, 40, 12 → 1, 1, 3. Sorted by points (most first), then name.
 * Returns a new list, each row with its `position`.
 */
export function rank<T extends { points: number; name: string }>(rows: T[]): (T & { position: number })[] {
  const sorted = [...rows].sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
  let position = 0;
  return sorted.map((r, i) => {
    if (i === 0 || r.points !== sorted[i - 1].points) position = i + 1;
    return { ...r, position };
  });
}

export type Move = { kind: "up" | "down" | "same" | "new" | "none"; by: number };

/** How a person moved against the period before. `before` is null when they had no points then. */
export function movement(now: number, before: number | null, pointsNow: number): Move {
  if (pointsNow === 0) return { kind: "none", by: 0 };
  if (before === null) return { kind: "new", by: 0 };
  if (before > now) return { kind: "up", by: before - now };
  if (before < now) return { kind: "down", by: now - before };
  return { kind: "same", by: 0 };
}

/** "1st", "2nd", "3rd", "4th", "11th", "22nd". */
export function ordinal(n: number): string {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${s}`;
}

/** The median of some numbers (the middle one; the lower middle for an even count), or null. */
export function median(values: number[]): number | null {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor((s.length - 1) / 2)];
}

/** "40 min", "3 hours", "2 days": how long something took, in plain words. */
export function howLong(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (min < 1) return "Under a minute";
  if (min < 60) return `${min} min`;
  const hours = Math.round(min / 60);
  if (hours < 48) return hours === 1 ? "1 hour" : `${hours} hours`;
  return `${Math.round(hours / 24)} days`;
}


/** Which of an email's two point steps it has earned so far: sent (+1), and sent to a lead (+2). */
export function emailPointSteps(status: EmailOutcome, forLead: boolean): { key: "sent" | "lead"; label: string; points: number; earned: boolean }[] {
  return [
    { key: "sent", label: "Sent", points: POINTS_SENT, earned: status !== "draft" },
    { key: "lead", label: "To a lead from the list", points: POINTS_LEAD, earned: status !== "draft" && forLead },
  ];
}

/** One plain line explaining an email's points so far, for a hover note. */
export function emailPointsNote(status: EmailOutcome, forLead: boolean): string {
  if (status === "draft") return forLead ? `Worth ${POINTS_MAX} points once it's sent` : `Worth ${POINTS_SENT} point once it's sent`;
  return forLead ? `${POINTS_SENT} for sending, ${POINTS_LEAD} for writing to a lead from the list` : `${POINTS_SENT} for sending`;
}
