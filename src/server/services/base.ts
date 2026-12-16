import "server-only";
import { getRepositories, type Repositories } from "@/server/repositories";

export async function service<T>(
  Ctor: new (repos: Repositories) => T,
): Promise<T> {
  return new Ctor(await getRepositories());
}

export type Ctx = {
  userId: string;
  userName: string;
  orgId: string;
  role: "admin" | "user";
  orgRole: "owner" | "admin" | "member";
};

export const isManager = (ctx: Pick<Ctx, "orgRole">): boolean =>
  ctx.orgRole === "owner" || ctx.orgRole === "admin";

export const isTeamAdmin = (ctx: Pick<Ctx, "role">): boolean =>
  ctx.role === "admin";

export type RepoSlice<K extends keyof Repositories> = Pick<Repositories, K>;

export function ctxOf(user: {
  id: string;
  name: string;
  orgId: string;
  role: "admin" | "user";
  orgRole: "owner" | "admin" | "member";
}): Ctx {
  return {
    userId: user.id,
    userName: user.name,
    orgId: user.orgId,
    role: user.role,
    orgRole: user.orgRole,
  };
}
