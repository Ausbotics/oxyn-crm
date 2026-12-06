export type Role = "owner" | "admin" | "member";

export type Member = {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
  paused: boolean;
  sent: number;
  leadEmails: number;
  followUps: number;
};

export const ROLE_LABEL: Record<Role, string> = { owner: "Owner", admin: "Admin", member: "Member" };
export const RANK: Record<Role, number> = { owner: 2, admin: 1, member: 0 };

export const FAILED = "Something went wrong just now. Please try again.";
