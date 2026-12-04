"use client";

import { ConfirmButton } from "@/components/ConfirmButton";
import { SubmitButton } from "@/components/SubmitButton";

/** The quiet buttons under the details: "Mark as not sent" (once sent) and Delete, each with its own error line. */
export function EmailQuietActions({
  sent,
  onNotSent,
  onDelete,
  undoError,
  deleteError,
}: {
  sent: boolean;
  onNotSent: () => Promise<void>;
  onDelete: () => Promise<void>;
  undoError: string | null;
  deleteError: string | null;
}) {
  return (
    <div className="side-quiet" data-tour="email-quiet">
      {sent && (
        <form action={onNotSent} className="inline-form" data-tour="email-undo">
          <SubmitButton className="btn btn-quiet btn-sm" pendingText="Saving…" data-tip="Puts it back to not sent">
            Mark as not sent
          </SubmitButton>
        </form>
      )}
      {undoError && (
        <p className="tt-error" role="alert">
          {undoError}
        </p>
      )}
      <form action={onDelete} className="inline-form" data-tour="email-delete">
        <ConfirmButton className="btn btn-quiet btn-sm btn-danger" label="Delete" confirmLabel="Click again to delete" pendingText="Deleting…" tip="Removes this email and its history for good" />
      </form>
      {deleteError && (
        <p className="tt-error" role="alert">
          {deleteError}
        </p>
      )}
    </div>
  );
}
