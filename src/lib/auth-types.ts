import type { OrgRole, PlatformRole } from "@/domain/types";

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
  impersonatedBy: string | null;
};

export type Viewer = Omit<User, "orgId" | "orgName" | "orgSlug" | "orgRole" | "role"> & {
  orgId: string | null;
  orgName: string | null;
  orgSlug: string | null;
  orgRole: OrgRole | null;
  role: "admin" | "user";
};

export type Membership = { orgId: string; name: string; slug: string; role: OrgRole; suspended: boolean; paused: boolean };
