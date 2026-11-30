import type { LeadPick } from "@/lib/leads";
import type { FollowUpPick } from "@/lib/follow-up-time";

/** The browser event that any TrackButton sends and the pop-up listens for. */
export const OPEN_EVENT = "track-email:open";

export type OpenDetail = { lead?: LeadPick; followUp?: FollowUpPick };

export function openTrackEmail(detail: OpenDetail) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail }));
}
