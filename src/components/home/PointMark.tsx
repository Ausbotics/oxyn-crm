import { Bolt } from "./icons";

/** A yellow bolt and a number: the points an email earned. A zero is a quiet dash. */
export function PointMark({ points }: { points: number }) {
  if (!points) return <span className="a-muted-text">—</span>;
  return (
    <span className="h-pts">
      <Bolt size={11} />
      <span className="a-num">{points}</span>
    </span>
  );
}
