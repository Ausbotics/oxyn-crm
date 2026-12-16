"use client";

import { POINTS_SENT } from "@/lib/game";
import { FormModal } from "../FormModal";
import { TrackEmailForm } from "./TrackEmailForm";
import { useTrackEmail } from "./useTrackEmail";

export function TrackEmailModal() {
  const t = useTrackEmail();
  const { followUp, lead, state, fresh, emailError } = t;
  return (
    <FormModal
      open={t.open}
      onClose={() => t.setOpen(false)}
      title={followUp ? `Follow-up ${followUp.step} to ${followUp.name}` : "Log an email"}
      description={
        followUp
          ? "Log the next email you sent to the same person."
          : t.asFollowUp
            ? "Log a follow-up to an email you already sent."
            : lead
            ? "Log the email you sent this lead."
            : "Log an email you sent from Gmail."
      }
      size="full"
      action={t.action}
      onSubmit={(e) => {
        t.setTouched(true);
        if (emailError) {
          e.preventDefault();
          t.emailRef.current?.focus();
        } else if (t.parentError) {
          e.preventDefault();
        }
      }}
      submitLabel="Log email"
      pendingText="Saving…"
      error={fresh ? state.message : undefined}
      note={`+${POINTS_SENT} point`}
    >
      <TrackEmailForm t={t} />
    </FormModal>
  );
}
