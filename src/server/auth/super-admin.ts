import "server-only";
import type { Repositories } from "@/server/repositories";
import { hashPassword, verifyPassword } from "./passwords";

import { env } from "@/env";
type SignUp = (input: {
  body: { email: string; password: string; name: string };
}) => Promise<{ user: { id: string } }>;

export async function ensureSuperAdmin(signUp: SignUp, repos: Repositories) {
  const { email, password, name: setName } = env.superAdmin;
  if (!email || !password) {
    console.warn(
      "[oxyn] SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD are not set, so there is no platform super admin.",
    );
    return;
  }
  if (password.length < 8) {
    console.warn(
      "[oxyn] SUPERADMIN_PASSWORD must be at least 8 characters. The platform super admin was not changed.",
    );
    return;
  }
  const name = setName || "Super Admin";

  const existing = await repos.users.findByEmail(email);
  let id = existing?.id;
  if (!id) {
    try {
      id = (await signUp({ body: { email, password, name } })).user.id;
      console.log("[oxyn] Created the platform super admin.");
    } catch (err) {
      // Another instance starting at the same time may have created the account first.
      id = (await repos.users.findByEmail(email))?.id;
      if (!id) throw err;
    }
  } else {
    const hash = await repos.users.credentialHash(id);
    const passwordChanged =
      !hash || !(await verifyPassword({ hash, password }));
    if (passwordChanged)
      await repos.users.setCredentialHash(id, await hashPassword(password));
    if (passwordChanged || existing?.platformRole !== "superadmin")
      await repos.platformUsers.revokeSessions(id);
  }
  await repos.platformUsers.makeSuperAdmin(id);
}
