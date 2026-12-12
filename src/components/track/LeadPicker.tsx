"use client";

import type { FollowUpPick } from "@/lib/follow-up-time";
import type { LeadPick } from "@/lib/leads";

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
          <label className="fu-choice" style={{ width: "fit-content" }}>
            <input type="checkbox" name="closing" value="1" />
            This is the close: the last email to them, with no reminder after it
          </label>
        </>
      )}
    </>
  );
}
