import { deleteMatchingLeads } from "@/app/lead-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { nf } from "./lead-format";

export function LeadAdminTools({ narrowed, matching, total, listQuery, csv }: { narrowed: boolean; matching: number; total: number; listQuery: string; csv: boolean }) {
  const count = narrowed ? matching : total;
  return (
    <>
      {csv ? (
        <a role="menuitem" className="guide-menu-link" href={`/leads/export${listQuery ? `?${listQuery}` : ""}`} download>
          {narrowed ? `Export these ${nf(matching)} as CSV` : "Export all as CSV"}
        </a>
      ) : (
        <a role="menuitem" className="guide-menu-link" href="/billing#plans">
          Export as CSV · on the Team plan
        </a>
      )}
      {count > 0 && (
        <form action={deleteMatchingLeads.bind(null, narrowed ? listQuery : "")} data-keep-open>
          <ConfirmButton
            label={narrowed ? `Delete these ${nf(matching)}` : "Delete all leads"}
            confirmLabel={`Sure? Delete ${nf(count)}`}
            pendingText="Deleting…"
            className="guide-menu-danger"
          />
        </form>
      )}
    </>
  );
}
