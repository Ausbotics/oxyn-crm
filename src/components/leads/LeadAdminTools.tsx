import { deleteMatchingLeads } from "@/app/lead-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { nf } from "./lead-format";

/** Export and bulk delete for owners and admins, as items in the page's "⋯" menu. They follow the filters when some are on. */
export function LeadAdminTools({ narrowed, matching, total, listQuery }: { narrowed: boolean; matching: number; total: number; listQuery: string }) {
  const count = narrowed ? matching : total;
  return (
    <>
      <a role="menuitem" className="guide-menu-link" href={`/leads/export${listQuery ? `?${listQuery}` : ""}`} download>
        {narrowed ? `Export these ${nf(matching)} as CSV` : "Export all as CSV"}
      </a>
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
