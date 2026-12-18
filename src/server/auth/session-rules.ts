import "server-only";
import { APIError } from "better-auth/api";
import type { Repositories } from "@/server/repositories";

export function beforeSessionCreate(getRepos: () => Promise<Repositories>) {
  return async <S extends { userId: string }>(session: S) => {
    const repos = await getRepos();
    const user = await repos.users.findById(session.userId);
    if (user && !user.active) {
      throw new APIError("FORBIDDEN", { message: "Your account is switched off. Ask your organization's owner to turn it back on.", code: "ACCOUNT_SWITCHED_OFF" });
    }
    const first = (await repos.members.listForUser(session.userId)).find((m) => !m.suspended && !m.paused);
    return { data: { ...session, ipAddress: null, userAgent: null, activeOrganizationId: first?.orgId ?? null } };
  };
}
