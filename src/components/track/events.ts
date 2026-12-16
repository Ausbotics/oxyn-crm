import type { LeadPick } from "@/lib/leads";
import type { FollowUpPick } from "@/lib/follow-up-time";

export const OPEN_EVENT = "track-email:open";

/**
 * `lead` opens the modal for that lead. With `follow`, it opens as a follow-up, picking the chain that holds
 * `follow.emailId` when given, else the newest one.
 */
export type OpenDetail = { lead?: LeadPick; followUp?: FollowUpPick; follow?: { emailId?: string } };

export function openTrackEmail(detail: OpenDetail) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail }));
}
