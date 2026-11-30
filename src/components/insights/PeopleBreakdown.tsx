import Link from "next/link";
import type { CSSProperties } from "react";
import { ChartCard, ChartEmpty, Legend, OUTCOME } from "@/components/charts";
import { Avatar } from "@/components/ui";

export type PersonCounts = {
  id: string;
  name: string;
  admin: boolean;
  sent: number;
  leadEmails: number;
  followUps: number;
};

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/**
 * Admin only: one row per person, what they sent in the last 30 days.
 * The bar is as long as their emails sent (the busiest person fills it), with the part to leads darker.
 * The counts beside it are the numbers to read.
 */
export function PeopleBreakdown({ people, meId }: { people: PersonCounts[]; meId: string }) {
  const rows = [...people].sort((a, b) => b.sent - a.sent || b.leadEmails - a.leadEmails || a.name.localeCompare(b.name));
  const max = Math.max(1, ...rows.map((r) => r.sent));
  const anySent = rows.some((r) => r.sent > 0);

  return (
    <ChartCard
      title="How each person is doing"
      note="Emails each person sent in the last 30 days"
      aside={anySent ? <Legend items={[{ label: "Other emails", color: OUTCOME.sent.color }, { label: "To leads", color: OUTCOME.lead.color }]} /> : undefined}
    >
      {!anySent ? (
        <ChartEmpty>Nobody on the team has sent an email in the last 30 days.</ChartEmpty>
      ) : (
        <ul className="who-rows">
          {rows.map((r) => (
            <li className="who-row" key={r.id}>
              <Link className="who-name" href={r.id === meId ? "/insights" : `/insights?user=${r.id}`} title={`See ${r.name}'s insights`}>
                <Avatar name={r.name} admin={r.admin} />
                <span>{r.id === meId ? `${r.name} (you)` : r.name}</span>
              </Link>
              <div
                className="who-bar"
                role="img"
                aria-label={`${r.name}: ${r.sent} sent, ${r.leadEmails} to leads`}
                data-tip={r.sent === 0 ? "Nothing sent yet" : `${r.sent} sent · ${r.leadEmails} to ${plural(r.leadEmails, "a lead", "leads")}`}
              >
                {r.sent > 0 && (
                  <span className="who-bar-fill" style={{ "--w": `${Math.max(3, (r.sent / max) * 100)}%` } as CSSProperties}>
                    {r.leadEmails > 0 && <i style={{ flexGrow: Math.min(r.leadEmails, r.sent) }} />}
                    {r.sent > r.leadEmails && <i className="rest" style={{ flexGrow: r.sent - r.leadEmails }} />}
                  </span>
                )}
              </div>
              <span className="who-n">
                <b>{r.sent}</b> sent
              </span>
              <span className="who-n">
                <b>{r.leadEmails}</b> to {plural(r.leadEmails, "a lead", "leads")}
              </span>
              <span className="who-n">
                <b>{r.followUps}</b> {plural(r.followUps, "follow-up", "follow-ups")}
              </span>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}
