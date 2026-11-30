"use client";

import type { FollowUpPick } from "@/lib/follow-up-time";
import type { LeadPick } from "@/lib/leads";

/** Under the address box: who the email is for when it started from a lead or from an earlier email. */
export function LeadPicker({ lead, followUp, onDrop }: { lead: LeadPick | null; followUp: FollowUpPick | null; onDrop: () => void }) {
  return (
    <>
      {lead && (
        <>
          <input type="hidden" name="leadId" value={lead.id} />
          <div className="modal-lead">
            <span className="a-cap">From your leads</span>
            <span className="small">
              {lead.name || lead.email}{lead.company ? `, ${lead.company}` : ""}
            </span>
            <button type="button" className="btn btn-quiet btn-sm" onClick={onDrop}>Use a different address</button>
          </div>
        </>
      )}
      {followUp && (
        <>
          <input type="hidden" name="followUpOf" value={followUp.parentId} />
          <div className="modal-lead">
            <span className="small">Follow-up {followUp.step} to {followUp.name}</span>
          </div>
        </>
      )}
    </>
  );
}
