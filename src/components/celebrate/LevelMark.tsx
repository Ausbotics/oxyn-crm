import { LeagueBadge } from "@/components/league/LeagueBadge";

/**
 * The badge used in the celebrations: the league badge for a level (Bronze III ... Legend).
 * `sweep` and `delay` are kept so older callers still compile; the flat badge has no sweep.
 */
export function LevelMark({ level, size = 96 }: { level: number; size?: number; sweep?: boolean; delay?: number }) {
  return <LeagueBadge level={level} size={size} decorative />;
}
