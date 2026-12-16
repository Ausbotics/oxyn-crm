import { RankBars, SERIES, type RankRow } from "@/components/charts";
import { POINTS_SENT } from "@/lib/game";
import type { LeadCounts } from "@/server/repositories/contracts/lead";
import { Bolt } from "./LeadIcons";
import { nf } from "./lead-format";

const PAY = [
  { n: 1, label: "You log the email", pts: POINTS_SENT, c: "a-c-blue" },
];

export function LeadPayNote() {
  return (
    <p className="lq-paynote" aria-label="How a quest pays">
      <span className="lq-paynote-k">How a quest pays</span>
      {PAY.map((p) => (
        <span className="lq-paynote-step" key={p.n}>
          <span className={`a-badge ${p.c}`} aria-hidden="true">
            {p.n}
          </span>
          {p.label}
          <b className="lq-pay-pts">
            <Bolt />+{p.pts}
          </b>
        </span>
      ))}
    </p>
  );
}

/** Lead totals as a ranked line chart, largest first. "Mine" is the part of Contacted you contacted. */
export function LeadStats({ counts }: { counts: LeadCounts }) {
  const total = counts.open + counts.held + counts.contacted;
  const rows: RankRow[] = [
    // Each total keeps its colour whatever its rank.
    { label: "Open", value: counts.open, color: SERIES[0] },
    { label: "Held", value: counts.held, color: SERIES[1] },
    { label: "Contacted", value: counts.contacted, color: SERIES[2] },
    { label: "Mine", value: counts.mineContacted, color: SERIES[3] },
  ].sort((a, b) => b.value - a.value);
  return (
    <section className="a-section lq-rank" aria-labelledby="lq-rank-title" data-tour="leads-stats">
      <div className="a-section-head">
        <h2 id="lq-rank-title" className="a-title a-title-lg">
          Lead totals
        </h2>
        <span className="a-cap">{nf(total)} in all</span>
      </div>
      <div className="lq-rank-body">
        <RankBars rows={rows} total={total} labelWidth={84} countOnly />
      </div>
      <table className="sr-only">
        <caption>Lead totals</caption>
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row">{r.label}</th>
              <td>{nf(r.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
