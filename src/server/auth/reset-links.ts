import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { and, eq, like } from "drizzle-orm";
import type { Db } from "@/db";
import { authVerifications } from "@/db/schema";

/**
 * The app never sends email, so a password reset link is handed to an admin to copy and pass on.
 * Better Auth calls `sendResetPassword` with the link; while `captureResetLink` runs, that link is
 * caught here instead of being sent anywhere.
 *
 *   const url = await captureResetLink(() => auth.api.requestPasswordReset({ body: { email, redirectTo: "/reset-password" } }));
 */
type Box = { url: string | null; done: (() => void) | null };

// One store for the whole process: Next can bundle this file more than once (pages vs. the auth route).
const g = globalThis as unknown as { __openrateResetStore?: AsyncLocalStorage<Box> };
const store = (g.__openrateResetStore ??= new AsyncLocalStorage<Box>());

export async function captureResetLink(run: () => Promise<unknown>): Promise<string | null> {
  const box: Box = { url: null, done: null };
  const arrived = new Promise<void>((resolve) => {
    box.done = resolve;
  });
  await store.run(box, run);
  // Better Auth may hand the link over just after the request itself is done: wait briefly for it.
  if (!box.url) await Promise.race([arrived, new Promise((r) => setTimeout(r, 3000))]);
  return box.url;
}

/** Plugged into Better Auth's emailAndPassword.sendResetPassword. */
export async function deliverResetLink({ url }: { url: string }) {
  const box = store.getStore();
  if (box) {
    box.url = url;
    box.done?.();
  }
  // Outside an admin request nothing is sent: there is no "forgot password" email in this app.
}

/**
 * Ends every reset link still waiting for this person. A new link replaces the older ones, and a used link
 * ends the rest, so a link left behind in a chat can't be used after the password was already changed.
 * (Better Auth keeps each link as a row in auth_verifications: identifier "reset-password:<token>", value = the person's id.)
 */
export async function dropResetLinks(db: Db, userId: string): Promise<void> {
  await db.delete(authVerifications).where(and(like(authVerifications.identifier, "reset-password:%"), eq(authVerifications.value, userId)));
}
