"use client";

import { useMemo, type CSSProperties } from "react";
import { GOAL_SEND } from "@/lib/goals";
import { goalDays, type GoalDay } from "@/lib/home-trends";

const LETTERS = ["M", "T", "W", "T", "F"];

function dayTip(d: GoalDay): string {
  const dateText = d.date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  let rest: string;
  if (d.today) rest = `${d.sent} sent so far today${d.state === "met" ? ", goal met" : ""}`;
  else if (d.state === "future") rest = "Later this week";
  else if (d.state === "before") rest = "Before you started";
  else rest = `${d.sent} sent${d.state === "met" ? ", goal met" : ""}`;
  return `${dateText}: ${rest}`;
}

/**
 * "Goal days": your last 6 weeks of working days as small squares, filled in when you sent the daily goal.
 * Days are the viewer's own, so it shows a skeleton until `now` (from useNow, in SideColumn) is known.
 */
export function GoalDaysCard({ times, olderSends, now }: { times: string[]; olderSends: boolean; now: Date | null }) {
  const data = useMemo(() => (now ? goalDays(times, now, { olderSends }) : null), [times, now, olderSends]);

  const summary = data
    ? data.counted === 0
      ? `No working days counted yet. Goal: ${data.goal} emails a day.`
      : `Goal of ${data.goal} emails a day met on ${data.met} of your last ${data.counted} working ${data.counted === 1 ? "day" : "days"}, with something sent on ${data.some} more.${
          data.bestRun >= 2 ? ` Longest run: ${data.bestRun} goal days in a row.` : ""
        }`
    : "";

  return (
    <section className="a-card a-card-pad h-side-card" aria-labelledby="goaldays-title" aria-busy={data ? undefined : true}>
      <div className="a-card-head">
        <h3 id="goaldays-title" className="a-title a-title-md">
          Goal days
        </h3>
        <span className="a-cap a-muted-text">{GOAL_SEND} emails a day</span>
      </div>
      {!data ? (
        <span className="sk" style={{ "--sk-h": "176px" } as CSSProperties} />
      ) : (
        <>
          <p className="h-gd-lead">
            {data.counted === 0 ? (
              `Send ${data.goal} emails on a working day to fill in a square.`
            ) : (
              <>
                Goal met on <b>{data.met}</b> of your last <b>{data.counted}</b> working {data.counted === 1 ? "day" : "days"}.
              </>
            )}
          </p>
          <div className="h-gd" role="img" aria-label={summary}>
            {LETTERS.map((l, i) => (
              <span key={i} className="h-gd-day" aria-hidden="true">
                {l}
              </span>
            ))}
            {data.weeks.flatMap((week) =>
              week.map((d, i) => (
                <i
                  key={d.key}
                  className={`h-gd-cell${i <= 1 ? " tip-left" : i === 4 ? " tip-right" : ""}`}
                  data-state={d.state}
                  data-today={d.today ? "" : undefined}
                  data-tip={dayTip(d)}
                />
              )),
            )}
          </div>
          <div className="legend">
            <span>
              <i style={{ "--c": "var(--g-blue)" } as CSSProperties} />
              Goal met
            </span>
            <span>
              <i style={{ "--c": "var(--h-gd-some)" } as CSSProperties} />
              Some sent
            </span>
            <span>
              <i style={{ "--c": "var(--a-track)" } as CSSProperties} />
              None
            </span>
          </div>
          <p className="h-streak-note">
            {data.bestRun >= 2 && `Longest run: ${data.bestRun} goal days in a row. `}
            Weekends don&apos;t count, like your streak.
          </p>
        </>
      )}
    </section>
  );
}
