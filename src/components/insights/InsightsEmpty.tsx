import { TrackButton } from "@/components/TrackEmail";

/**
 * Insights with nothing sent in the last 30 days: one friendly card in place of a page of empty charts.
 * `whose` is "your", "Meera's" or "everyone's"; only your own view offers the button to log an email.
 */
export function InsightsEmpty({ whose }: { whose: string }) {
  const own = whose === "your";
  return (
    <section className="card ins-empty" aria-labelledby="ins-empty-title">
      <span className="ins-empty-art" aria-hidden="true">
        <svg viewBox="0 0 48 48" width="48" height="48">
          <rect x="6" y="26" width="8" height="14" rx="3" style={{ fill: "color-mix(in oklab, var(--g-blue) 32%, var(--g-blue-wash))" }} />
          <rect x="20" y="16" width="8" height="24" rx="3" style={{ fill: "color-mix(in oklab, var(--g-blue) 32%, var(--g-blue-wash))" }} />
          <rect x="34" y="8" width="8" height="32" rx="3" style={{ fill: "var(--g-blue)" }} />
        </svg>
      </span>
      <h2 id="ins-empty-title">{own ? "Your insights start with one email" : "Nothing to show yet"}</h2>
      <p>
        {own
          ? "Log an email you sent from Gmail and this page fills in: how many you send each day, how many go to leads, your follow-ups, and the times you usually send."
          : whose === "everyone's"
            ? "Nobody on the team has logged an email in the last 30 days."
            : `${whose.replace(/'s$/, "")} hasn't logged an email in the last 30 days.`}
      </p>
      {own && <TrackButton>Log your first email</TrackButton>}
    </section>
  );
}
