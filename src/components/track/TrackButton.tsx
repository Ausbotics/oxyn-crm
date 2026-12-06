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
  tour,
}: {
  className?: string;
  children: ReactNode;
  lead?: LeadPick;
  followUp?: FollowUpPick;
  tour?: string;
}) {
  return (
    <button type="button" className={className} data-tour={tour} onClick={() => openTrackEmail({ lead, followUp })}>
      {children}
    </button>
  );
}
