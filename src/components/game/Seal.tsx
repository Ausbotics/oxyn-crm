import { StampArt, type StampState } from "./StampArt";

const PX = { sm: 32, md: 44, lg: 64 } as const;
export type SealSize = keyof typeof PX;

export function Seal({
  mark,
  earned = false,
  id,
  size = "md",
  progress = 0,
}: {
  mark: string;
  earned?: boolean;
  id?: string;
  size?: SealSize;
  progress?: number;
}) {
  const state: StampState = earned ? "earned" : progress > 0 ? "near" : "none";
  return <StampArt id={id} mark={mark} state={state} progress={progress} px={PX[size]} className={`st-${size}`} />;
}
