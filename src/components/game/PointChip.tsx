export type PointKind = "sent" | "lead";

function kindFor(points: number): PointKind {
  return points >= 2 ? "lead" : "sent";
}

export function PointChip({ points, earned = true, size = "md", kind }: { points: number; earned?: boolean; size?: "sm" | "md"; kind?: PointKind }) {
  if (points <= 0) {
    return (
      <span className={`gb-chip gb-chip-${size} gb-chip-zero`}>
        <span aria-hidden="true">—</span>
        <span className="sr-only">No points</span>
      </span>
    );
  }
  return (
    <span className={`gb-chip gb-chip-${size} ${earned ? `gb-chip-on gb-k-${kind ?? kindFor(points)}` : "gb-chip-off"}`}>
      <span aria-hidden="true">+{points}</span>
      <span className="sr-only">
        {points === 1 ? "1 point" : `${points} points`}
        {earned ? "" : ", not yet"}
      </span>
    </span>
  );
}
