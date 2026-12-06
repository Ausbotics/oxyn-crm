export const MAX_GOAL = 10_000;

export type Goal = { activities: number | null; meetings: number | null };
export type GoalProgress = { weekStart: Date; weekEnd: Date; activities: { done: number; target: number | null }; meetings: { done: number; target: number | null } };

export function readGoal(v: unknown): number | null | undefined {
  if (v === null || v === undefined) return null;
  const t = String(v).trim();
  if (t === "") return null;
  if (!/^\d+$/.test(t)) return undefined;
  const n = Number(t);
  if (n === 0) return null;
  return n <= MAX_GOAL ? n : undefined;
}
