import { LEVELS, leagueFor, POINTS_LEAD, POINTS_SENT } from "@/lib/game";

const RULES = [
  { label: "You log the email", pts: POINTS_SENT, c: "blue" },
  { label: "It's to a lead from the list", pts: POINTS_LEAD, c: "pink" },
] as const;

/** How points work, in plain words, from the real point values. */
export function HowPoints({ level }: { level: number }) {
  return (
    <section className="a-card a-card-pad lb-how" aria-labelledby="how-title" data-tour="lb-how">
      <h2 id="how-title" className="a-title a-title-md">
        How you earn points
      </h2>
      <ul className="lb-rules">
        {RULES.map((r) => (
          <li key={r.label}>
            <span className={`lb-rule-tile a-c-${r.c}`} aria-hidden="true" />
            <span className="lb-rule-label">{r.label}</span>
            <span className="lb-rule-pts a-num">+{r.pts}</span>
          </li>
        ))}
      </ul>
      <p className="lb-note">
        Emails count on the day they were sent. You are in {leagueFor(level).name}. Leagues come from all the points you have ever earned and never go down. {leagueFor(2).name} starts at {LEVELS[1]} points.
      </p>
    </section>
  );
}
