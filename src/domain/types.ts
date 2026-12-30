export const PLATFORM_ROLES = ["superadmin", "user"] as const;
export const ORG_ROLES = ["owner", "admin", "member"] as const;
export const STATUSES = ["draft", "sent"] as const;
export const EMAIL_STATUSES = STATUSES;
/** Where an email sits in its chain: the first email, a follow-up, or the closing email. */
export const EMAIL_TYPES = ["initiate", "follow-up", "close"] as const;
export const FOLLOW_UP_RULES = ["always"] as const;
export const INVITATION_STATUSES = [
  "pending",
  "accepted",
  "rejected",
  "canceled",
] as const;
export const SHARE_KINDS = ["email", "report", "leaderboard", "lead"] as const;
export const INTERACTION_CHANNELS = [
  "linkedin",
  "call",
  "whatsapp",
  "meeting",
  "informal",
  "other",
] as const;
/** How often a person gets their pending todos by email: every N of one of these. */
export const REMINDER_UNITS = ["hours", "days", "weeks", "months"] as const;
export const LEAD_STAGES = [
  "replied",
  "interested",
  "meeting",
  "won",
  "lost",
] as const;

export type PlatformRole = (typeof PLATFORM_ROLES)[number];
export type OrgRole = (typeof ORG_ROLES)[number];
export type Status = (typeof STATUSES)[number];
export type EmailStatus = (typeof EMAIL_STATUSES)[number];
export type EmailType = (typeof EMAIL_TYPES)[number];
export type FollowUpRule = (typeof FOLLOW_UP_RULES)[number];
export type ShareKind = (typeof SHARE_KINDS)[number];
export type InteractionChannel = (typeof INTERACTION_CHANNELS)[number];
export type ReminderUnit = (typeof REMINDER_UNITS)[number];
export type LeadStage = (typeof LEAD_STAGES)[number];

export function emailStatus(stored: string): EmailStatus {
  return stored === "draft" ? "draft" : "sent";
}

export type NotifyPrefs = Partial<
  Record<"followUps" | "leads" | "team" | "shares" | "sounds", boolean>
>;
