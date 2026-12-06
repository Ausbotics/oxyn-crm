import { LevelPrize } from "./LevelPrize";

export type LevelMarkState = "reached" | "passed" | "next" | "later";
export type LevelMarkSize = "sm" | "md" | "lg";

export function LevelMark({
  level,
  state = "reached",
  size = "md",
  decorative = false,
}: {
  level: number;
  state?: LevelMarkState;
  size?: LevelMarkSize;
  decorative?: boolean;
}) {
  return <LevelPrize level={level} state={state} size={size} decorative={decorative} />;
}
