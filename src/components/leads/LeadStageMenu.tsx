"use client";

import { setLeadStage } from "@/app/lead-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { LEAD_STAGES, STAGE_LABEL, type LeadStage } from "@/lib/leads";

/** In a contacted lead's "⋯" menu: move it along (replied, interested, meeting, won, not interested) or clear the stage. */
export function LeadStageMenu({ id, stage }: { id: string; stage: LeadStage | null }) {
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
