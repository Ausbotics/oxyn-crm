export const LEVELS = [0, 25, 75, 150, 300, 500, 800, 1200, 1700, 2300, 3000, 4000, 5200, 6600, 8200, 10000, 12000, 14500, 17500, 21000] as const;
const LEVEL_STEP_AFTER = 4000;

export function levelStart(level: number): number {
  if (level <= LEVELS.length) return LEVELS[level - 1];
  return LEVELS[LEVELS.length - 1] + (level - LEVELS.length) * LEVEL_STEP_AFTER;
}

export type Level = { level: number; from: number; to: number; toGo: number; progress: number };

export function levelFor(total: number): Level {
  let level = 1;
  while (levelStart(level + 1) <= total) level++;
  const from = levelStart(level);
  const to = levelStart(level + 1);
  return { level, from, to, toGo: to - total, progress: (total - from) / (to - from) };
}

