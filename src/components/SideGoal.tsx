import Link from "next/link";
import type { GoalService } from "@/server/services/goal.service";

type Goal = NonNullable<Awaited<ReturnType<GoalService["progress"]>>>;

/** This week's goal, kept in view in the sidebar. Shows activities when that goal is set, otherwise meetings. */
export function SideGoal({ goal }: { goal: Goal }) {
  const pick =
    goal.activities.target !== null
      ? { what: "activities", done: goal.activities.done, target: goal.activities.target }
      : goal.meetings.target !== null
        ? { what: "meetings", done: goal.meetings.done, target: goal.meetings.target }
        : null;
  if (!pick) return null;
  const pct = Math.min(100, Math.round((pick.done / Math.max(1, pick.target)) * 100));
  return (
    <Link href="/" className="side-goal" aria-label={`Weekly goal: ${pick.done} of ${pick.target} ${pick.what}`}>
      <span className="side-goal-top">
        <span>Weekly goal</span>
        <b>
          {pick.done} / {pick.target}
        </b>
      </span>
      <span className="side-goal-bar" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </span>
    </Link>
  );
}
