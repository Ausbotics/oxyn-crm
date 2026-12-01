import Link from "next/link";
import { HeldSeen } from "@/components/touch/HeldStamp";
import { LEADS_PAGE_SIZE, type LeadFilters, type LeadRecord, type LeadRow } from "@/lib/leads";
import type { LeadSuggestions } from "./LeadFields";
import { CLEAR_FILTERS } from "./LeadFilterPanel";
import { LeadRowItem } from "./LeadRowItem";
import { leadsHref, nf } from "./lead-format";

/** "Nothing matches": the filters left no leads. */
export function LeadNoMatch({ f }: { f: LeadFilters }) {
  return (
    <div className="a-card lq-empty">
      <h3 className="a-title a-title-md">Nothing matches</h3>
      <p>No leads fit what you picked. Try other words or take a filter off.</p>
      <div className="lq-empty-acts">
        <Link href={leadsHref(f, CLEAR_FILTERS)} className="a-btn a-btn-ghost">
          Show all leads
        </Link>
      </div>
    </div>
  );
}

/** The page of leads as a list with column headings, and the count and pager in its footer. */
export function LeadTable({
  rows,
  myHeld,
  f,
  matching,
  total,
  narrowed,
  meId,
  isAdmin,
  suggestions,
}: {
  rows: LeadRow[];
  myHeld: LeadRecord[];
  f: LeadFilters;
  matching: number;
  total: number;
  narrowed: boolean;
  meId: string;
  isAdmin: boolean;
  suggestions: LeadSuggestions;
}) {
  if (rows.length === 0) return <LeadNoMatch f={f} />;
  const from = (f.page - 1) * LEADS_PAGE_SIZE + 1;
  const to = Math.min(f.page * LEADS_PAGE_SIZE, matching);
  const heldIds = [...new Set([...myHeld.map((h) => h.id), ...rows.filter((r) => r.state === "held" && r.heldBy === meId).map((r) => r.id)])];
  return (
    <>
      <div className="a-card lq-list" data-tour="leads-list">
        <div className="a-list">
          <div className="lq-thead" aria-hidden="true">
            <span className="lq-th-lead">Lead</span>
            <span>Company</span>
            <span>Status</span>
            <span />
          </div>
          {rows.map((r) => (
            <LeadRowItem key={r.id} r={r} meId={meId} isAdmin={isAdmin} suggestions={suggestions} />
          ))}
        </div>
        <HeldSeen userId={meId} ids={heldIds} />
        <ListFoot f={f} from={from} to={to} matching={matching} total={total} narrowed={narrowed} />
      </div>
    </>
  );
}

/** Under the rows, inside the card: "Showing 1–100 of N" with Previous / Show more. */
function ListFoot({ f, from, to, matching, total, narrowed }: { f: LeadFilters; from: number; to: number; matching: number; total: number; narrowed: boolean }) {
  return (
    <>
      <div className="lq-foot">
        <span className="a-muted-text">
          {narrowed ? `Showing ${nf(from)}–${nf(to)} of ${nf(matching)} (${nf(total)} in all)` : `Showing ${nf(from)}–${nf(to)} of ${nf(matching)}`}
        </span>
        <span className="lq-pager">
          {f.page > 1 && (
            <Link href={leadsHref(f, { page: f.page - 1 })} className="a-btn a-btn-ghost a-btn-sm">
              Previous
            </Link>
          )}
          {to < matching && (
            <Link href={leadsHref(f, { page: f.page + 1 })} className="a-btn a-btn-ghost a-btn-sm">
              Show more
            </Link>
          )}
        </span>
      </div>
    </>
  );
}
