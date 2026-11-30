import type { Move } from "@/lib/game";

const places = (n: number) => (n === 1 ? "1 place" : `${n} places`);

/**
 * How someone moved against the period before, small and quiet: a green arrow up or a red arrow down with the number of
 * places, a small NEW label, or nothing at all when the place is the same. Words are there for screen readers.
 */
export function MoveMark({ move }: { move: Move }) {
  if (move.kind === "up" || move.kind === "down") {
    const up = move.kind === "up";
    const words = `${up ? "Up" : "Down"} ${places(move.by)} on the period before`;
    return (
      <span className={`lb-move ${up ? "lb-up" : "lb-down"}`} title={words}>
        <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
          <path d={up ? "M6 2.4l3.6 5.7H2.4z" : "M2.4 3.9h7.2L6 9.6z"} />
        </svg>
        <span aria-hidden="true">{move.by}</span>
        <span className="sr-only">{words}</span>
      </span>
    );
  }
  if (move.kind === "new") {
    return (
      <span className="lb-move lb-new" title="Not on the board in the period before">
        New
      </span>
    );
  }
  return null;
}
