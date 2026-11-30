"use client";

import { format, startOfDay, subDays } from "date-fns";
import { useEffect, useState } from "react";
import { ChartCard, ChartEmpty, Legend, OUTCOME } from "./charts";

const DAYS = 30;
type Day = { label: string; sent: number; leads: number };

/**
 * Emails sent per day for the last 30 days, with the part that went to leads from the lead list filled in darker.
 * Days are the viewer's own days, so it is worked out in the browser.
 */
export function Trend({
  sent,
  leads,
  title = "Last 30 days",
  note = "Emails sent each day, and how many of them went to leads",
}: {
  /** When each email was sent. */
  sent: string[];
  /** When each email to a lead from the lead list was sent (a part of `sent`). */
  leads: string[];
  title?: string;
  note?: string;
}) {
  const [days, setDays] = useState<Day[] | null>(null);

  useEffect(() => {
    const today = startOfDay(new Date());
    const list = Array.from({ length: DAYS }, (_, i) => {
      const d = subDays(today, DAYS - 1 - i);
      return { key: d.getTime(), label: format(d, "d MMM"), sent: 0, leads: 0 };
    });
    const at = new Map(list.map((d) => [d.key, d]));
    for (const iso of sent) { const d = at.get(startOfDay(new Date(iso)).getTime()); if (d) d.sent++; }
    for (const iso of leads) { const d = at.get(startOfDay(new Date(iso)).getTime()); if (d) d.leads++; }
    setDays(list);
  }, [sent, leads]);

  const totalSent = days?.reduce((n, d) => n + d.sent, 0) ?? 0;
  const totalLeads = days?.reduce((n, d) => n + d.leads, 0) ?? 0;
  const max = Math.max(1, ...(days?.map((d) => d.sent) ?? [1]));

  return (
    <ChartCard
      title={title}
      note={note}
      aside={
        <Legend
          items={[
            { label: "Other emails", color: OUTCOME.sent.color, value: days ? totalSent - totalLeads : undefined },
            { label: "To leads", color: OUTCOME.lead.color, value: days ? totalLeads : undefined },
          ]}
        />
      }
    >
      {days && totalSent === 0 ? (
        <ChartEmpty>No emails sent in the last 30 days.</ChartEmpty>
      ) : (
        <>
          <div className="trend-bars" role="img" aria-label={`${totalSent} sent in the last 30 days, ${totalLeads} of them to leads`}>
            {(days ?? []).map((d) => (
              <div className="trend-col" key={d.label} data-tip={d.sent === 0 ? `${d.label} · nothing sent` : `${d.label} · ${d.sent} sent, ${d.leads} to ${d.leads === 1 ? "a lead" : "leads"}`}>
                {d.sent > 0 && (
                  <div className="trend-sent" style={{ height: `${Math.max(4, (d.sent / max) * 100)}%` }}>
                    {d.leads > 0 && <div className={`trend-lead${d.leads >= d.sent ? " all" : ""}`} style={{ height: `${(Math.min(d.leads, d.sent) / d.sent) * 100}%` }} />}
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="chart-axis" aria-hidden="true">
            <span>{days?.[0].label ?? " "}</span>
            <span>{days ? "Today" : " "}</span>
          </div>
        </>
      )}
    </ChartCard>
  );
}
