/**
 * The app's shared vocabulary: roles, statuses and kinds, with no dependency on any database.
 * Contracts, services, pages and client components import these from here. The Drizzle schema
 * (src/db/schema.ts) uses the same lists for its CHECK constraints and re-exports them.
 */

/**
 * Who can do what.
 *  - Platform role (users.role): "superadmin" runs the whole platform (every organization).
 *    Everyone else is "user". The super admin account comes from SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD.
 *  - Organization role (members.role): "owner" (the org's super admin, the person who signed the org up),
 *    "admin" (can manage the team), "member" (sees only their own emails).
 */
export const PLATFORM_ROLES = ["superadmin", "user"] as const;
export const ORG_ROLES = ["owner", "admin", "member"] as const;
/**
 * Every value the emails.status column may hold. "maybe", "opened" and "clicked" are only in emails
 * saved before the app stopped counting opens and clicks; the app reads them as "sent" (see emailStatus below).
 */
export const STATUSES = ["draft", "sent", "maybe", "opened", "clicked"] as const;
/** What an email's status means in the app: not sent yet, or sent. */
export const EMAIL_STATUSES = ["draft", "sent"] as const;
export const EVENT_KINDS = ["real", "maybe", "ignored"] as const;
/** "not_opened" is only in older rows; new reminders are always "always". */
export const FOLLOW_UP_RULES = ["always", "not_opened"] as const;
export const INVITATION_STATUSES = ["pending", "accepted", "rejected", "canceled"] as const;
export const SHARE_KINDS = ["email", "report", "leaderboard", "lead"] as const;
/**
 * Where a contacted lead stands after the first email, in order. `leads.stage` is empty until someone sets it
 * (or marks that the lead replied to an email). "lost" means they said no.
 */
/** Ways of touching a lead besides a logged email. */
export const INTERACTION_CHANNELS = ["linkedin", "call", "whatsapp", "meeting", "informal", "other"] as const;
export const LEAD_STAGES = ["replied", "interested", "meeting", "won", "lost"] as const;

export type PlatformRole = (typeof PLATFORM_ROLES)[number];
export type OrgRole = (typeof ORG_ROLES)[number];
export type Status = (typeof STATUSES)[number];
export type EmailStatus = (typeof EMAIL_STATUSES)[number];
export type EventKind = (typeof EVENT_KINDS)[number];
export type FollowUpRule = (typeof FOLLOW_UP_RULES)[number];
export type ShareKind = (typeof SHARE_KINDS)[number];
export type InteractionChannel = (typeof INTERACTION_CHANNELS)[number];
export type LeadStage = (typeof LEAD_STAGES)[number];

/** A stored status as the app reads it: the old "opened", "maybe" and "clicked" count as plain "sent". */
export function emailStatus(stored: string): EmailStatus {
  return stored === "draft" ? "draft" : "sent";
}

/**
 * Which in-app notices a person wants. Missing keys mean "on". Older saved settings may also hold
 * "opens" or "clicks"; nothing reads those any more.
 */
export type NotifyPrefs = Partial<Record<"followUps" | "leads" | "team" | "shares" | "sounds", boolean>>;
