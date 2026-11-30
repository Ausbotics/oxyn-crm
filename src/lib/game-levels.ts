/* Levels. See game.ts for the whole set. Nothing here reads the database. */

// ---------- Levels ----------

/** All-time points needed for each level: Level 1 starts at 0, Level 2 at 25, and so on. */
/** Where each of the 20 levels starts, in all-time points. Each has its own prize (src/components/game/LevelPrize.tsx). */
export const LEVELS = [0, 25, 75, 150, 300, 500, 800, 1200, 1700, 2300, 3000, 4000, 5200, 6600, 8200, 10000, 12000, 14500, 17500, 21000] as const;
/** Past Level 20, every further level is this many points more. */
const LEVEL_STEP_AFTER = 4000;

/** All-time points at which a level starts: levelStart(1) is 0, levelStart(2) is 25, and so on. */
export function levelStart(level: number): number {
  if (level <= LEVELS.length) return LEVELS[level - 1];
  return LEVELS[LEVELS.length - 1] + (level - LEVELS.length) * LEVEL_STEP_AFTER;
}

export type Level = { level: number; from: number; to: number; toGo: number; progress: number };

/** The level for a number of all-time points, and how far it is to the next one (progress 0 to 1). */
export function levelFor(total: number): Level {
  let level = 1;
  while (levelStart(level + 1) <= total) level++;
  const from = levelStart(level);
  const to = levelStart(level + 1);
  return { level, from, to, toGo: to - total, progress: (total - from) / (to - from) };
}

