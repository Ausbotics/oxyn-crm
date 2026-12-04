export type Role = "owner" | "admin" | "member";

export type Member = {
  id: string;
  name: string;
  email: string;
  role: Role;
  /** Can use this organization (account on and not paused here). */
  active: boolean;
  /** Paused in this organization (their other organizations are not affected). */
  paused: boolean;
  /** Emails sent (not counting ones still to be sent). */
  sent: number;
  /** Sent emails that were for a lead from the lead list. */
  leadEmails: number;
  /** Sent emails that were a later step in a chain (a follow-up). */
  followUps: number;
};

export const ROLE_LABEL: Record<Role, string> = { owner: "Owner", admin: "Admin", member: "Member" };
export const RANK: Record<Role, number> = { owner: 2, admin: 1, member: 0 };

/** What the row says when a request never got an answer (the server's own "no" is shown as it is). */
export const FAILED = "Something went wrong just now. Please try again.";
