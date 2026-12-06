import { LeagueBadge } from "@/components/league/LeagueBadge";

export function LevelMark({ level, size = 96 }: { level: number; size?: number; sweep?: boolean; delay?: number }) {
  return <LeagueBadge level={level} size={size} decorative />;
}
