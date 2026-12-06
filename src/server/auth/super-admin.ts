import "server-only";
import type { Repositories } from "@/server/repositories";
import { hashPassword, verifyPassword } from "./passwords";

type SignUp = (input: { body: { email: string; password: string; name: string } }) => Promise<{ user: { id: string } }>;

export async function ensureSuperAdmin(signUp: SignUp, repos: Repositories) {
  const email = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SUPERADMIN_PASSWORD;
  if (!email || !password) {
    console.warn("[oxyn] SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD are not set, so there is no platform super admin.");
    return;
  }
  if (password.length < 8) {
    console.warn("[oxyn] SUPERADMIN_PASSWORD must be at least 8 characters. The platform super admin was not changed.");
    return;
  }
  const name = process.env.SUPERADMIN_NAME?.trim() || "Super Admin";

  const existing = await repos.users.findByEmail(email);
  let id = existing?.id;
  if (!id) {
    id = (await signUp({ body: { email, password, name } })).user.id;
    console.log(`[oxyn] Created the platform super admin: ${email}`);
  } else {
    const hash = await repos.users.credentialHash(id);
    const passwordChanged = !hash || !(await verifyPassword({ hash, password }));
    if (passwordChanged) await repos.users.setCredentialHash(id, await hashPassword(password));
    if (passwordChanged || existing?.platformRole !== "superadmin") await repos.platformUsers.revokeSessions(id);
  }
  await repos.platformUsers.makeSuperAdmin(id);
}
