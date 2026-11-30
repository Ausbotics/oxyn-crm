"use client";

import { hoursLeftText, todaysGoals } from "@/lib/goals";
import { Chest } from "./icons";

const GOAL_COLOURS = { send: "blue", lead: "pink", followup: "orange" } as const;

export function GoalsCard({
  times,
  leadTimes,
  followUpTimes,
  due,
  now,
}: {
  times: string[];
  leadTimes: string[];
  followUpTimes: string[];
  due: number;
  now: Date | null;
}) {
  const goals = now ? todaysGoals({ sentTimes: times, leadTimes, followUpTimes, followUpsDue: due }, now) : null;
  return (
    <section className="a-card a-card-pad h-side-card h-goals" aria-labelledby="goals-title" data-tour="home-goals">
      <div className="a-card-head">
        <h3 id="goals-title" className="a-title a-title-md">
          Today&apos;s goals
        </h3>
        <span className="a-cap" style={{ color: "var(--a-orange-ink)" }}>
          {now ? hoursLeftText(now) : " "}
        </span>
      </div>
      {(goals ?? [null, null, null]).map((g, i) => (
        <div key={g?.key ?? i} className="h-goal">
          {g ? (
            <>
              <span className={`a-badge a-badge-lg a-c-${GOAL_COLOURS[g.key]}`} aria-hidden="true">
                {g.need}
              </span>
              <div className="h-goal-body">
                <span className="h-goal-label">{g.label}</span>
                <div className="h-goal-bar">
                  <div className="a-bar" role="progressbar" aria-valuemin={0} aria-valuemax={g.need} aria-valuenow={g.have} aria-label={g.label}>
                    <span className="a-bar-fill" style={{ width: `${(g.have / g.need) * 100}%` }} />
                    <span className="a-bar-text h-goal-text">
                      {g.have} / {g.need}
                    </span>
                  </div>
                  <Chest done={g.done} />
                </div>
              </div>
            </>
          ) : (
            <div className="h-goal-body" style={{ minHeight: 56 }} />
          )}
        </div>
      ))}
    </section>
  );
}
