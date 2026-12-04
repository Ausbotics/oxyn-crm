import type { GoalProgress } from "@/lib/weekly-goals";

function Bar({ label, done, target }: { label: string; done: number; target: number }) {
  const pct = Math.min(100, Math.round((done / target) * 100));
  return (
    <li>
      <div className="cp-bar-head">
        <strong>{label}</strong>
        <span>
          {done} of {target}
          {done >= target ? " · goal met" : ""}
        </span>
      </div>
      <div className="cp-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${label} this week`}>
        <span style={{ width: `${pct}%` }} />
      </div>
    </li>
  );
}

/** Home: this week's goal set by the owner (activities and meetings), with progress so far. */
export function WeeklyGoalCard({ data }: { data: GoalProgress }) {
  const left = Math.max(0, Math.ceil((data.weekEnd.getTime() - Date.now()) / 86_400_000));
  return (
    <section className="a-card a-card-pad h-trend-card" aria-labelledby="wg-title">
      <div className="a-card-head">
        <h3 id="wg-title" className="a-title a-title-md">
          This week&apos;s goal
        </h3>
        <span className="a-cap a-muted-text">
          {left} {left === 1 ? "day" : "days"} left
        </span>
      </div>
      <ul className="cp-bars">
        {data.activities.target !== null && <Bar label="Activities" done={data.activities.done} target={data.activities.target} />}
        {data.meetings.target !== null && <Bar label="Meetings" done={data.meetings.done} target={data.meetings.target} />}
      </ul>
    </section>
  );
}
