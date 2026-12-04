import type { OrgRole, PlatformRole } from "@/domain/types";

/**
 * The signed-in person, inside their current organization.
 *
 * `role` is the person's TEAM role in the current organization, kept as "admin" | "user"
 * so every page can ask `user.role === "admin"`: owners and admins are "admin", members are "user".
 * `orgRole` is the exact organization role, `platformRole` says whether they run the whole platform.
 */
export type User = {
  id: string;
  email: string;
  name: string;
  role: "admin" | "user";
  active: boolean;
  onboardedAt: Date | null;
  orgId: string;
  orgName: string;
  orgSlug: string;
  orgRole: OrgRole;
  platformRole: PlatformRole;
  /** Set while the platform super admin is viewing the app as this person. */
  impersonatedBy: string | null;
};

/** Signed in, but maybe not (yet) in any organization. */
export type Viewer = Omit<User, "orgId" | "orgName" | "orgSlug" | "orgRole" | "role"> & {
  orgId: string | null;
  orgName: string | null;
  orgSlug: string | null;
  orgRole: OrgRole | null;
  role: "admin" | "user";
};

/** One organization the person belongs to. `suspended`: paused by the platform; `paused`: this person is paused there. */
export type Membership = { orgId: string; name: string; slug: string; role: OrgRole; suspended: boolean; paused: boolean };
