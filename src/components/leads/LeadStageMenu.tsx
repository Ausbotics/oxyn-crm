"use client";

import { setLeadDeal, setLeadStage } from "@/app/lead-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { LEAD_STAGES, STAGE_LABEL, type LeadStage } from "@/lib/leads";

/** In a contacted lead's "⋯" menu: move it along (replied, interested, meeting, won, not interested) or clear the stage. */
export function LeadStageMenu({ id, stage, dealValue, closeOn }: { id: string; stage: LeadStage | null; dealValue: number | null; closeOn: string | null }) {
  return (
    <>
      <div className="rm-head" aria-hidden="true">
        Move to
      </div>
      {LEAD_STAGES.map((s) => (
        <form key={s} action={setLeadStage.bind(null, id, s)}>
          <SubmitButton className={`rm-item${stage === s ? " rm-on" : ""}`} pendingText="Saving…" aria-pressed={stage === s}>
            {STAGE_LABEL[s]}
            {stage === s ? " ✓" : ""}
          </SubmitButton>
        </form>
      ))}
      <div className="rm-head" aria-hidden="true">
        Deal
      </div>
      <form action={setLeadDeal.bind(null, id)} className="rm-deal" data-keep-open>
        <input name="value" inputMode="numeric" className="input" placeholder="Worth (₹)" aria-label="What the deal is worth in rupees" defaultValue={dealValue ?? ""} />
        <input name="closeOn" type="date" className="input" aria-label="Expected close date" defaultValue={closeOn ?? ""} />
        <SubmitButton className="rm-item" pendingText="Saving…">
          Save deal
        </SubmitButton>
      </form>
      {stage && (
        <form action={setLeadStage.bind(null, id, "")}>
          <SubmitButton className="rm-item" pendingText="Saving…">
            Clear stage
          </SubmitButton>
        </form>
      )}
    </>
  );
}
