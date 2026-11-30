import "server-only";
import { APIError } from "better-auth/api";
import type { Repositories } from "@/server/repositories";

/**
 * Runs before Better Auth saves a new session (every sign-in, sign-up, and "view as").
 *  - A switched-off account can't sign in.
 *  - The session opens the person's first organization they can use (not paused there, not suspended).
 */
export function beforeSessionCreate(getRepos: () => Promise<Repositories>) {
  return async <S extends { userId: string }>(session: S) => {
    const repos = await getRepos();
    const user = await repos.users.findById(session.userId);
    if (user && !user.active) {
      throw new APIError("FORBIDDEN", { message: "Your account is switched off. Ask your organization's owner to turn it back on." });
    }
    const first = (await repos.members.listForUser(session.userId)).find((m) => !m.suspended && !m.paused);
    // Nothing about where or on what device someone signed in is kept: no IP address, no browser details.
    return { data: { ...session, ipAddress: null, userAgent: null, activeOrganizationId: first?.orgId ?? null } };
  };
}
