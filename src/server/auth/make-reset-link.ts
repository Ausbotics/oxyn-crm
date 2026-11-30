import "server-only";
import { getAuth } from "./auth";
import { captureResetLink } from "./reset-links";

/** How long a reset link works (matches `resetPasswordTokenExpiresIn` in auth.ts). */
export const RESET_LINK_HOURS = 24;

/**
 * Asks Better Auth for a password reset link for this email and returns it (nothing is emailed).
 * Callers must have checked that the person asking is allowed to do this.
 */
export async function makeResetLink(email: string): Promise<{ url: string; expiresAt: Date }> {
  const auth = await getAuth();
  const url = await captureResetLink(() => auth.api.requestPasswordReset({ body: { email, redirectTo: "/reset-password" } }));
  if (!url) throw new Error("Better Auth gave no reset link");
  return { url, expiresAt: new Date(Date.now() + RESET_LINK_HOURS * 3_600_000) };
}
