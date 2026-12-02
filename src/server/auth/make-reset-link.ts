import "server-only";
import { getDb } from "@/db";
import { getRepositories } from "@/server/repositories";
import { getAuth } from "./auth";
import { captureResetLink, dropResetLinks } from "./reset-links";

/** How long a reset link works (matches `resetPasswordTokenExpiresIn` in auth.ts). */
export const RESET_LINK_HOURS = 24;

/**
 * Asks Better Auth for a password reset link for this email and returns it (nothing is emailed).
 * Callers must have checked that the person asking is allowed to do this.
 * An older link for the same person stops working, like an older invite link does.
 */
export async function makeResetLink(email: string): Promise<{ url: string; expiresAt: Date }> {
  const auth = await getAuth();
  const person = await (await getRepositories()).users.findByEmail(email);
  if (person) await dropResetLinks(await getDb(), person.id);
  const url = await captureResetLink(() => auth.api.requestPasswordReset({ body: { email, redirectTo: "/reset-password" } }));
  if (!url) throw new Error("Better Auth gave no reset link");
  return { url, expiresAt: new Date(Date.now() + RESET_LINK_HOURS * 3_600_000) };
}
