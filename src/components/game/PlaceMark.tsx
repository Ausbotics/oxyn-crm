import { ordinal } from "@/lib/game";

/** Ribbon, disc and number colours for 1st, 2nd and 3rd. */
const MEDALS = {
  1: { ribbon: "var(--a-red)", disc: "var(--a-gold)", inner: "var(--a-gold-light)", text: "#8a5a00" },
  2: { ribbon: "var(--a-blue)", disc: "var(--a-silver)", inner: "var(--a-silver-light)", text: "#4b5563" },
  3: { ribbon: "var(--a-green)", disc: "var(--a-bronze)", inner: "var(--a-bronze-light)", text: "#6b3f17" },
} as const;

/**
 * A place on the board. 1st to 3rd get a drawn medal (ribbon, disc, number); 4th and below get a green number.
 * `none` is for someone with no points in the period: a grey dash.
 */
export function PlaceMark({ place, none = false }: { place: number; none?: boolean }) {
  if (none) {
    return (
      <span className="lb-place lb-place-none" role="img" aria-label="No place yet">
        <span aria-hidden="true">—</span>
      </span>
    );
  }
  const m = place >= 1 && place <= 3 ? MEDALS[place as 1 | 2 | 3] : null;
  if (!m) {
    return (
      <span className="lb-place lb-place-plain" role="img" aria-label={`${ordinal(place)} place`}>
        <span aria-hidden="true">{place}</span>
      </span>
    );
  }
  return (
    <span className="lb-place" role="img" aria-label={`${ordinal(place)} place`}>
      <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true" focusable="false">
        <path d="M6 1h14l-3 9H9z" fill={m.ribbon} />
        <circle cx="13" cy="19" r="10" fill={m.disc} />
        <circle cx="13" cy="19" r="6.5" fill={m.inner} />
        <text x="13" y="23" textAnchor="middle" fontFamily="var(--font-game), sans-serif" fontWeight="500" fontSize="11" fill={m.text}>
          {place}
        </text>
      </svg>
    </span>
  );
}
