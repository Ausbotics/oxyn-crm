"use client";

import { useEffect, useState } from "react";
import { ChartCard, ChartEmpty, ChartFoot, HeatKey, Heatmap } from "@/components/charts";

const DAY_PLURALS = ["Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays", "Sundays"];
const two = (n: number) => String(n).padStart(2, "0");
const hourName = (h: number) => `${two(h)}:00 to ${two((h + 1) % 24)}:00`;
/** Below this many emails, naming a "busiest" time would be guesswork. */
const ENOUGH = 5;

type Busy = { slotDay: number; slotHour: number; day: number; hour: number };

/**
 * When emails get sent: one square per weekday and hour, plus a line naming the busiest times in words.
 * `title` says whose sending it is ("When you send", "When Meera sends", "When the team sends").
 * Days and hours are the viewer's own, so all of it is worked out in the browser.
 */
export function BusyTimes({ sent, title = "When you send" }: { sent: string[]; title?: string }) {
  const [busy, setBusy] = useState<Busy | null>(null);

  useEffect(() => {
    const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
    const days = Array<number>(7).fill(0);
    const hours = Array<number>(24).fill(0);
    for (const iso of sent) {
      const d = new Date(iso);
      const day = (d.getDay() + 6) % 7;
      grid[day][d.getHours()]++;
      days[day]++;
      hours[d.getHours()]++;
    }
    let slotDay = 0;
    let slotHour = 0;
    grid.forEach((row, d) => row.forEach((v, h) => { if (v > grid[slotDay][slotHour]) { slotDay = d; slotHour = h; } }));
    setBusy({ slotDay, slotHour, day: days.indexOf(Math.max(...days)), hour: hours.indexOf(Math.max(...hours)) });
  }, [sent]);

  return (
    <ChartCard title={title} note="Each square is one hour of one weekday, in your own time. Darker means more emails sent" aside={sent.length ? <HeatKey /> : undefined}>
      {sent.length === 0 ? (
        <ChartEmpty>No emails sent in the last 30 days, so there is no pattern to show yet.</ChartEmpty>
      ) : (
        <>
          <Heatmap times={sent} noun="email" />
          <ChartFoot>
            {!busy ? (
              " "
            ) : sent.length < ENOUGH ? (
              <>Only {sent.length} {sent.length === 1 ? "email" : "emails"} so far, too few to name a busiest time.</>
            ) : (
              <>
                Busiest hour of the week: <b>{DAY_PLURALS[busy.slotDay]}, {hourName(busy.slotHour)}</b>. Across all days, most emails go out on{" "}
                <b>{DAY_PLURALS[busy.day]}</b> and between <b>{hourName(busy.hour).replace(" to ", " and ")}</b>.
              </>
            )}
          </ChartFoot>
        </>
      )}
    </ChartCard>
  );
}
