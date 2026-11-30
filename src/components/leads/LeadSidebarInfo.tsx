import { POINTS_LEAD, POINTS_SENT } from "@/lib/game";
import type { LeadCounts } from "@/server/repositories/contracts/lead";
import { nf } from "./lead-format";

const PAY = [
  { n: 1, label: "You log the email", pts: POINTS_SENT, c: "a-c-blue" },
  { n: 2, label: "Extra because it's a lead from the list", pts: POINTS_LEAD, c: "a-c-pink" },
];

/** "How a quest pays": the points for each step. */
export function LeadPayCard() {
  return (
    <section className="a-card a-card-pad lq-card" aria-label="How a quest pays">
      <h3 className="a-title a-title-md">How a quest pays</h3>
      {PAY.map((p) => (
        <div className="lq-pay" key={p.n}>
          <span className={`a-badge ${p.c}`} aria-hidden="true">
            {p.n}
          </span>
          <span className="lq-pay-label">{p.label}</span>
          <b className="lq-pay-pts">+{p.pts}</b>
        </div>
      ))}
    </section>
  );
}

/** The four totals tiles. */
export function LeadStats({ counts }: { counts: LeadCounts }) {
  const tiles = [
    { n: counts.open, label: "Open" },
    { n: counts.held, label: "Held" },
    { n: counts.contacted, label: "Contacted" },
    { n: counts.mineContacted, label: "Yours" },
  ];
  return (
    <div className="a-tiles lq-stats" role="group" aria-label="Lead totals">
      {tiles.map((t) => (
        <div className="a-tile" key={t.label}>
          <div>
            <span className="a-num">{nf(t.n)}</span>
            <span className="a-tile-label">{t.label}</span>
          </div>
        </div>
      ))}
    </div>
  );
}
