"use client";

import type { ReactNode } from "react";
import type { FollowUpPick } from "@/lib/follow-up-time";
import type { LeadPick } from "@/lib/leads";
import { openTrackEmail } from "./events";

export function TrackButton({
  className = "btn btn-primary",
  children,
  lead,
  followUp,
  follow,
  tour,
}: {
  className?: string;
  children: ReactNode;
  lead?: LeadPick;
  followUp?: FollowUpPick;
  /** With `lead`: open as a follow-up to one of your emails to them. */
  follow?: { emailId?: string };
  tour?: string;
}) {
  return (
    <button type="button" className={className} data-tour={tour} onClick={() => openTrackEmail({ lead, followUp, follow })}>
      {children}
    </button>
  );
}
