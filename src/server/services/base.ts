import "server-only";
import { getRepositories, type Repositories } from "@/server/repositories";

/**
 * Services hold the business rules. Each one gets the repositories in its constructor
 * (dependency injection), so it can be tested with in-memory fakes and never imports a database.
 *
 *   const leads = await service(LeadService);
 *   await leads.claim(ctx, leadId);
 */
export async function service<T>(Ctor: new (repos: Repositories) => T): Promise<T> {
  return new Ctor(await getRepositories());
}

/** Who is asking: every service method that touches tenant data takes this first. */
export type Ctx = {
  userId: string;
  userName: string;
  orgId: string;
  /** Team role in the organization: owners and admins are "admin". */
  role: "admin" | "user";
  orgRole: "owner" | "admin" | "member";
};

/** Owners and admins of the organization (by the organization role). Use this for "who manages the team / sees the whole team". */
export const isManager = (ctx: Pick<Ctx, "orgRole">): boolean => ctx.orgRole === "owner" || ctx.orgRole === "admin";

/** The team role "admin" (owners and admins). Used for "see or change anyone's" rules on emails and shares. */
export const isTeamAdmin = (ctx: Pick<Ctx, "role">): boolean => ctx.role === "admin";

/**
 * The part of the repositories a service really uses. A service takes `RepoSlice<"members" | "audit">` instead of
 * the whole `Repositories`, so it can only reach what it needs (and tests only have to fake that much).
 */
export type RepoSlice<K extends keyof Repositories> = Pick<Repositories, K>;

/** Builds a Ctx from the signed-in person (src/lib/auth.ts User). */
export function ctxOf(user: { id: string; name: string; orgId: string; role: "admin" | "user"; orgRole: "owner" | "admin" | "member" }): Ctx {
  return { userId: user.id, userName: user.name, orgId: user.orgId, role: user.role, orgRole: user.orgRole };
}
