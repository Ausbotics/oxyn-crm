"use client";

import { useMemo, type CSSProperties } from "react";
import { formatCount, formatDelta, weeklyPace, type Pace } from "@/lib/home-trends";
import { useNow } from "./useNow";

/** Axis labels that are hidden on narrow screens so they don't run into each other. */
const MINOR = new Set([1, 3, 5, 6]);

/**
 * "This week vs. your usual": emails sent in each of the last 8 weeks, and how this week so far
 * compares with the same point of your usual week. Weeks and "now" are the viewer's own, so it
 * waits for the browser clock (a skeleton until then) and never reads the time while rendering.
 */
export function PaceCard({ times, olderSends }: { times: string[]; olderSends: boolean }) {
  const now = useNow();
  const pace = useMemo(() => (now ? weeklyPace(times, now, { olderSends }) : null), [times, now, olderSends]);

  // The pill in the head: how this week so far compares with your usual by this point.
  let pill: { text: string; tone: "up" | "down" | "same" } | null = null;
  if (pace && pace.any && pace.usual !== null && pace.delta !== null) {
    const d = formatDelta(pace.delta);
    const rounded = Math.round(pace.delta * 10);
    pill = { text: d ? `${d} vs usual` : "Same as usual", tone: rounded > 0 ? "up" : rounded < 0 ? "down" : "same" };
  }

  return (
    <section className="a-card a-card-pad h-trend-card" aria-labelledby="pace-title" aria-busy={pace ? undefined : true}>
      <div className="a-card-head">
        <h3 id="pace-title" className="a-title a-title-md">
          This week vs. your usual
        </h3>
        {pill && (
          <span className="h-delta" data-tone={pill.tone}>
            {pill.text}
          </span>
        )}
      </div>
      {!pace ? (
        <span className="sk" style={{ "--sk-h": "190px" } as CSSProperties} />
      ) : !pace.any ? (
        <p className="h-trend-empty">
          {olderSends
            ? "Nothing sent in the last 8 weeks. Log an email to get going again."
            : "Nothing sent yet. Once you send emails, each week shows up here, along with how this week compares with your usual."}
        </p>
      ) : (
        <PaceBody pace={pace} />
      )}
    </section>
  );
}

function PaceBody({ pace }: { pace: Pace }) {
  const { weeks, usual } = pace;
  const n = weeks.length;
  const max = Math.max(1, ...weeks.map((w) => w.total), usual ?? 0);

  const summary =
    `Emails sent each week over the last ${n} weeks: ` +
    weeks.map((w) => `${w.current ? "this week so far" : `week of ${w.label}`} ${w.total}`).join(", ") +
    "." +
    (usual !== null ? ` By ${pace.pointLabel} you usually have ${formatCount(usual)}; this week you have ${pace.thisWeek}.` : "");

  return (
    <>
      <div className="h-pace-head">
        <span className="h-pace-num a-num">{pace.thisWeek}</span>
        <span className="h-pace-label">sent so far this week</span>
      </div>
      <p className="h-trend-sub">
        {usual !== null
          ? `By ${pace.pointLabel} you have usually sent ${formatCount(usual)}, on average over your last ${pace.usualWeeks === 1 ? "week" : `${pace.usualWeeks} weeks`}.`
          : "After your first full week, you'll see how each week compares with your usual."}
      </p>

      <div className="h-pace" role="img" aria-label={summary}>
        <div className="h-pace-cols" style={{ "--n": n } as CSSProperties}>
          {weeks.map((w, i) => {
            const tip = w.current ? `This week so far: ${w.total} sent` : `Week of ${w.label}: ${w.total} sent, ${w.byNow} by ${pace.pointLabel}`;
            return (
              <div className={`h-pace-col${i < 2 ? " tip-left" : i >= n - 2 ? " tip-right" : ""}`} data-tip={tip} key={w.label}>
                {w.total > 0 && (
                  <span className={`h-pace-bar${w.current ? " is-current" : ""}`} style={{ height: `${(w.total / max) * 100}%` }}>
                    {w.byNow > 0 && <span className={`h-pace-now${w.byNow === w.total ? " all" : ""}`} style={{ height: `${(w.byNow / w.total) * 100}%` }} />}
                  </span>
                )}
              </div>
            );
          })}
          {usual !== null && <span className="h-pace-usual" aria-hidden="true" style={{ bottom: `${(usual / max) * 100}%` }} />}
        </div>
        <div className="h-pace-axis" aria-hidden="true" style={{ "--n": n } as CSSProperties}>
          {weeks.map((w, i) => (
            <span key={w.label} className={[w.current ? "is-current" : "", MINOR.has(i) ? "h-pace-minor" : ""].filter(Boolean).join(" ") || undefined}>
              {w.current ? "This week" : w.label}
            </span>
          ))}
        </div>
      </div>

      <div className="legend h-pace-legend">
        <span>
          <i style={{ "--c": "var(--g-blue)" } as CSSProperties} />
          By this point in the week
        </span>
        <span>
          <i style={{ "--c": "var(--h-pace-rest)" } as CSSProperties} />
          Rest of the week
        </span>
        {usual !== null && (
          <span>
            <i className="h-legend-dash" />
            Your usual
          </span>
        )}
      </div>
    </>
  );
}
