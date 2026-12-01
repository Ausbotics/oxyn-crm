import { POINTS_SENT } from "@/lib/game";
import type { LeadCounts } from "@/server/repositories/contracts/lead";
import { Bolt } from "./LeadIcons";
import { nf } from "./lead-format";

const PAY = [{ n: 1, label: "You log the email", pts: POINTS_SENT, c: "a-c-blue" }];

/** "How a quest pays", in one line for the page header: the points for each step. */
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
