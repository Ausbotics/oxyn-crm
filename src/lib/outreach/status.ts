import type { LeadStatus } from "./mapping";

/** A lead's outreach status as people see it: Verified wins over the profile status. */
export type OutreachStatus = LeadStatus | "verified";

export const OUTREACH_STATUS_LABEL: Record<OutreachStatus, string> = {
  verified: "Verified",
  research: "Needs research",
  ready: "Ready",
  waiting: "Waiting",
  closed: "Closed",
};

export const OUTREACH_STATUS_HELP: Record<OutreachStatus, string> = {
  verified: "A teammate checked this lead; outreach goes ahead even with gaps in the profile.",
  research: "The profile agent fills these gaps before any outreach goes out.",
  ready: "The profile is complete and the next email is due.",
  waiting: "The profile is complete; the next email isn't due yet.",
  closed: "This lead won't get outreach emails.",
};
