/** Weekly goals: a target number of activities and meetings per person per week. Plain code, shared by server and pages. */
export const MAX_GOAL = 10_000;

export type Goal = { activities: number | null; meetings: number | null };
export type GoalProgress = { weekStart: Date; weekEnd: Date; activities: { done: number; target: number | null }; meetings: { done: number; target: number | null } };

/** A typed target: empty = none, otherwise a whole number from 1 to MAX_GOAL. `undefined` when it isn't usable. */
export function readGoal(v: unknown): number | null | undefined {
  if (v === null || v === undefined) return null;
  const t = String(v).trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isInteger(n) && n >= 1 && n <= MAX_GOAL ? n : undefined;
}
