import "server-only";
import { getRepositories } from "@/server/repositories";
import { getAuth } from "./auth";
import { captureResetLink, dropResetLinks } from "./reset-links";

export const RESET_LINK_HOURS = 24;

export async function makeResetLink(
  email: string,
): Promise<{ url: string; expiresAt: Date }> {
  const auth = await getAuth();
  const repos = await getRepositories();
  const person = await repos.users.findByEmail(email);
  if (person) await dropResetLinks(repos.resetLinks, person.id);
  const url = await captureResetLink(() =>
    auth.api.requestPasswordReset({
      body: { email, redirectTo: "/reset-password" },
    }),
  );
  if (!url) throw new Error("Better Auth gave no reset link");
  return {
    url,
    expiresAt: new Date(Date.now() + RESET_LINK_HOURS * 3_600_000),
  };
}
