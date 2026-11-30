import "server-only";
import type { Repositories } from "@/server/repositories";
import { hashPassword, verifyPassword } from "./passwords";

type SignUp = (input: { body: { email: string; password: string; name: string } }) => Promise<{ user: { id: string } }>;

/**
 * The platform super admin ("super super admin") comes from SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD.
 * Made on first start; if the password in the env file changes, the account follows it on the next start.
 */
export async function ensureSuperAdmin(signUp: SignUp, repos: Repositories) {
  const email = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPERADMIN_PASSWORD;
  if (!email || !password) {
    console.warn("[openrate] SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD are not set, so there is no platform super admin.");
    return;
  }
  if (password.length < 8) {
    console.warn("[openrate] SUPERADMIN_PASSWORD must be at least 8 characters. The platform super admin was not changed.");
    return;
  }
  const name = process.env.SUPERADMIN_NAME?.trim() || "Super Admin";

  const existing = await repos.users.findByEmail(email);
  let id = existing?.id;
  if (!id) {
    id = (await signUp({ body: { email, password, name } })).user.id;
    console.log(`[openrate] Created the platform super admin: ${email}`);
  } else {
    const hash = await repos.users.credentialHash(id);
    const passwordChanged = !hash || !(await verifyPassword({ hash, password }));
    if (passwordChanged) await repos.users.setCredentialHash(id, await hashPassword(password));
    // Someone may have signed up with this email before it became the super admin's, or the password
    // was just changed here: sign that account out everywhere, so only the password in the env file works.
    if (passwordChanged || existing?.platformRole !== "superadmin") await repos.platformUsers.revokeSessions(id);
  }
  await repos.platformUsers.makeSuperAdmin(id);
}
