"use client";

import { POINTS_LEAD, POINTS_SENT } from "@/lib/game";
import { FormModal } from "../FormModal";
import { TrackEmailForm } from "./TrackEmailForm";
import { useTrackEmail } from "./useTrackEmail";

/** The form itself. It lives once in the app shell and opens from any TrackButton. */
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
          ? "Note down the next email you send to the same person in Gmail. It's joined to your earlier email."
          : lead
            ? "Note down the email you send this lead from Gmail. They're held for you once you save, and you'll get points and a reminder to follow up."
            : "Note down an email you send from Gmail. You'll get points and a reminder to follow up."
      }
      size="full"
      action={t.action}
      onSubmit={(e) => {
        t.setTouched(true);
        if (emailError) {
          e.preventDefault();
          t.emailRef.current?.focus();
        }
      }}
      submitLabel="Log email"
      pendingText="Saving…"
      error={fresh ? state.message : undefined}
      note={`Earns ${POINTS_SENT} point once sent, ${POINTS_LEAD} more when it's to a lead from the lead list.`}
    >
      <TrackEmailForm t={t} />
    </FormModal>
  );
}
