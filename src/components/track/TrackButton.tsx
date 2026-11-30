"use client";

import type { ReactNode } from "react";
import type { FollowUpPick } from "@/lib/follow-up-time";
import type { LeadPick } from "@/lib/leads";
import { openTrackEmail } from "./events";

/**
 * Any button that opens the "Log an email" form. Pass `lead` to start from a lead on the team list,
 * or `followUp` to write the next email in a chain (same person, address fixed).
 */
export function TrackButton({
  className = "btn btn-primary",
  children,
  lead,
  followUp,
  tour,
}: {
  className?: string;
  children: ReactNode;
  lead?: LeadPick;
  followUp?: FollowUpPick;
  /** Where a guide can point (data-tour). */
  tour?: string;
}) {
  return (
    <button type="button" className={className} data-tour={tour} onClick={() => openTrackEmail({ lead, followUp })}>
      {children}
    </button>
  );
}
