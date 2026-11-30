import { deleteMatchingLeads } from "@/app/lead-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { nf } from "./lead-format";

/** Export and bulk delete for owners and admins. They follow the filters when some are on. */
export function LeadAdminTools({ narrowed, matching, total, listQuery }: { narrowed: boolean; matching: number; total: number; listQuery: string }) {
  const count = narrowed ? matching : total;
  return (
    <div className="lq-top lq-admin">
      <a className="a-btn a-btn-ghost" href={`/leads/export${listQuery ? `?${listQuery}` : ""}`} download data-tip="Saves the list as a spreadsheet file">
        {narrowed ? "Export these" : "Export CSV"}
      </a>
      {count > 0 && (
        <form action={deleteMatchingLeads.bind(null, narrowed ? listQuery : "")}>
          <ConfirmButton
            label={narrowed ? `Delete these ${nf(matching)}` : "Delete all"}
            confirmLabel={`Sure? Delete ${nf(count)}`}
            pendingText="Deleting…"
            className="a-btn a-btn-ghost lead-delete-all"
            tip="Removes every lead that matches. Asks you to confirm"
          />
        </form>
      )}
    </div>
  );
}
