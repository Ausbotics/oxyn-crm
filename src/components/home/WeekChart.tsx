"use client";

import { useState, type CSSProperties } from "react";
import { ordinal } from "@/lib/game";
import { weekRace, weekStandings, type WeekRow } from "@/lib/goals";
import { useNow } from "./useNow";

const W = 560;
const H = 170;
const LEFT = 34;
const TOP = 18;
const BOTTOM = 146;
const XS = Array.from({ length: 7 }, (_, i) => 44 + i * 85);

/** Round the top of the scale up to a tidy number, with four even steps. */
function scaleTop(max: number): number {
  const step = Math.max(1, Math.ceil(max / 3 / 5) * 5);
  return step * 3;
}

/**
 * "Points this week": you (blue) against the person in first place (grey), a point for each day of the last 7.
 * If you are first, the grey line is whoever is second. Hover or tab to a day to see the numbers.
 */
export function WeekChart({ rows, meId }: { rows: WeekRow[]; meId: string }) {
  const now = useNow();
  const [hover, setHover] = useState<number | null>(null);

  const race = now ? weekRace(rows, meId, now) : null;
  if (!race || !now) {
    return (
      <div className="a-card a-card-pad h-chart-card" aria-busy="true">
        <div className="h-chart-skel" />
      </div>
    );
  }

  const mine = race.me?.perDay ?? Array(7).fill(0);
  const rival = race.rival;
  const { standings } = weekStandings(rows, now);
  const rivalPlace = rival ? standings.findIndex((s) => s.id === rival.id) + 1 : 0;
  const max = Math.max(1, ...mine, ...(rival?.perDay ?? []));
  const top = scaleTop(max);
  const y = (v: number) => BOTTOM - (v / top) * (BOTTOM - TOP);
  const line = (vals: number[]) => vals.map((v, i) => `${XS[i]},${y(v)}`).join(" ");
  const rivalName = rival ? rival.name.split(" ")[0] : "";
  const gridValues = [0, top / 3, (2 * top) / 3, top];
  const total = race.me?.total ?? 0;
  const dayName = (i: number) => race.days[i].date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

  const summary = `Your points each day this week${rival ? ` against ${rivalName}'s` : ""}: ${race.days.map((d, i) => `${d.label} ${mine[i]}`).join(", ")}`;

  return (
    <div className="a-card a-card-pad h-chart-card">
      <div className="h-legend">
        <span className="h-legend-row h-legend-me">
          <span className="h-dot" style={{ background: "var(--a-blue)" }} />
          <span>You</span>
          <b>{total} pts</b>
        </span>
        {rival && (
          <span className="h-legend-row">
            <span className="h-dot h-dot-ring" />
            <span>
              {rivalName}, in {ordinal(rivalPlace)}
            </span>
            <b>{rival.total} pts</b>
          </span>
        )}
      </div>

      <div className="h-chart" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={summary} className="h-chart-svg">
          <g stroke="var(--a-line-soft)" strokeWidth="1">
            {gridValues.map((g) => (
              <line key={g} x1={LEFT} y1={y(g)} x2={W} y2={y(g)} />
            ))}
          </g>
          <g className="h-axis" fontSize="11">
            {gridValues.map((g) => (
              <text key={g} x={LEFT - 8} y={y(g) + 4} textAnchor="end">
                {Math.round(g)}
              </text>
            ))}
          </g>
          {hover !== null && <line x1={XS[hover]} y1={TOP - 6} x2={XS[hover]} y2={BOTTOM} stroke="var(--a-line)" strokeWidth="2" />}
          {rival && <polyline points={line(rival.perDay)} fill="none" stroke="var(--a-chart-rival)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />}
          <polyline points={line(mine)} fill="none" stroke="var(--a-blue)" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
          {mine.map((v, i) => (
            <circle key={i} cx={XS[i]} cy={y(v)} r={hover === i || i === 6 ? 5.5 : 4.5} fill="var(--a-blue)" stroke="var(--a-card)" strokeWidth="2" />
          ))}
          <g className="h-axis" fontSize="11" textAnchor="middle">
            {race.days.map((d, i) => (
              <text key={d.key} x={XS[i]} y={166} className={i === 6 ? "h-axis-today" : undefined}>
                {d.label}
              </text>
            ))}
          </g>
          {XS.map((x, i) => (
            <rect
              key={i}
              x={x - 42}
              y={0}
              width={85}
              height={H}
              fill="transparent"
              tabIndex={0}
              role="img"
              aria-label={`${dayName(i)}: you ${mine[i]}${rival ? `, ${rivalName} ${rival.perDay[i]}` : ""}`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              className="h-hit"
            />
          ))}
        </svg>
        {hover !== null && (
          <div className="h-tip" style={{ left: `${(XS[hover] / W) * 100}%`, "--x": (XS[hover] / W) * 100 } as CSSProperties} role="tooltip">
            <span className="h-tip-date">{dayName(hover)}</span>
            <span className="h-tip-row">
              <span className="h-dot" style={{ background: "var(--a-blue)" }} />
              <span>You</span>
              <b>{mine[hover]}</b>
            </span>
            {rival && (
              <span className="h-tip-row">
                <span className="h-dot" style={{ background: "var(--a-chart-rival)" }} />
                <span>{rivalName}</span>
                <b>{rival.perDay[hover]}</b>
              </span>
            )}
          </div>
        )}
      </div>
      {!rival && <p className="h-chart-note">Nobody else has points this week yet.</p>}
    </div>
  );
}
