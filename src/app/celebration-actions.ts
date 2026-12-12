"use server";

import { requireUser } from "@/lib/auth";
import { logError } from "@/lib/log";
import { getRepositories } from "@/server/repositories";
import type { SeenCelebration } from "@/server/repositories/contracts/compliance";

const DAY = 86_400_000;
const KINDS = new Set<SeenCelebration["kind"]>(["streak", "goals", "medal"]);

function plausible(kind: SeenCelebration["kind"], period: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(period)) return false;
  const at = Date.parse(`${period}T12:00:00Z`);
  if (Number.isNaN(at)) return false;
  const off = Math.abs(Date.now() - at);
  return kind === "medal" ? off <= 9 * DAY : off <= 2 * DAY;
}

/**
 * Record that a once-per-period celebration played, so it doesn't play again for that day/week on any device.
 * Returns false when it was already recorded.
 */
export async function markCelebrationSeen(
  kind: string,
  period: string,
): Promise<boolean> {
  const user = await requireUser();
  const k = kind as SeenCelebration["kind"];
  if (!KINDS.has(k) || !plausible(k, period)) return false;
  try {
    return await (
      await getRepositories()
    ).celebrationsSeen.mark(user.id, user.orgId, { kind: k, period });
  } catch (err) {
    logError("[oxyn] could not record a seen celebration", err);
    return false;
  }
}
