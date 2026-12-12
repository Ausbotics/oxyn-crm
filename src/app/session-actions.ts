"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { getAuth } from "@/server/auth/auth";
import { logError } from "@/lib/log";
import { getRepositories } from "@/server/repositories";
import { requireViewer } from "@/lib/auth";
import { limitAttempts } from "@/server/auth/rate-limit";
import { service } from "@/server/services/base";
import { AccountService } from "@/server/services/account.service";
import { TeamError } from "@/server/services/team.service";
import { text } from "./action-helpers";

import { env } from "@/env";
async function clearAuthCookies() {
  try {
    const store = await cookies();
    const secure = env.isProd;
    for (const { name } of store.getAll()) {
      if (!/^(__Secure-)?oxyn\./.test(name)) continue;
      store.set(name, "", {
        path: "/",
        maxAge: 0,
        expires: new Date(0),
        httpOnly: true,
        sameSite: "lax",
        secure: secure || name.startsWith("__Secure-"),
      });
    }
  } catch (err) {
    logError("[oxyn] could not clear sign-in cookies", err);
  }
}

/** Write a security event for whoever is signed in now. Never blocks the sign-out itself. */
async function auditSession(action: string, impersonation = false) {
  try {
    const auth = await getAuth();
    const s = await auth.api.getSession({ headers: await headers() });
    if (!s) return;
    const by =
      (s.session as { impersonatedBy?: string | null }).impersonatedBy ?? null;
    if (impersonation && !by) return;
    await (
      await getRepositories()
    ).audit.record({
      orgId: null,
      actorId: impersonation ? by : s.user.id,
      action,
      targetType: "user",
      targetId: s.user.id,
      meta: impersonation ? { name: s.user.name } : undefined,
    });
  } catch (err) {
    logError(`[oxyn] could not record ${action}`, err);
  }
}

async function endSession() {
  const auth = await getAuth();
  await auditSession("auth.sign_out");
  await auth.api
    .signOut({ headers: await headers() })
    .catch((err) => logError("[oxyn] sign-out failed", err));
  await clearAuthCookies();
}

export async function logout(form?: FormData) {
  await endSession();
  const next = form instanceof FormData ? text(form, "next") : "";
  redirect(safeNext(next, "/login"));
}

export async function stopImpersonating() {
  const auth = await getAuth();
  await auditSession("platform.impersonate_end", true);
  try {
    await auth.api.stopImpersonating({ headers: await headers() });
  } catch (err) {
    logError("[oxyn] could not stop viewing as", err);
    await endSession();
    redirect("/login");
  }
  redirect("/admin");
}

export type DeleteAccountState = {
  error?: string;
  field?: "current" | "confirm";
};

/** Delete the signed-in person's own account, after checking their password again. */
export async function deleteMyAccount(
  _prev: DeleteAccountState,
  form: FormData,
): Promise<DeleteAccountState> {
  const viewer = await requireViewer();
  const auth = await getAuth();
  const h = await headers();
  const s = await auth.api.getSession({ headers: h });
  if (
    (s?.session as { impersonatedBy?: string | null } | undefined)
      ?.impersonatedBy
  ) {
    return {
      error:
        "You're viewing the app as someone else. Their account can only be deleted by them.",
    };
  }
  if (text(form, "confirm").trim().toUpperCase() !== "DELETE")
    return { error: "Type DELETE to confirm.", field: "confirm" };
  const password = String(form.get("current") ?? "");
  if (!password)
    return {
      error: "Type your password to delete your account.",
      field: "current",
    };
  if (
    !(
      await limitAttempts(`account-delete|${viewer.id}`, {
        window: 15 * 60,
        max: 5,
      })
    ).allowed
  ) {
    return {
      error: "Too many tries in a row. Wait a few minutes, then try again.",
      field: "current",
    };
  }
  const right = await auth.api
    .verifyPassword({ headers: h, body: { password } })
    .then(
      () => true,
      () => false,
    );
  if (!right)
    return {
      error: "That isn't your password. Try typing it again.",
      field: "current",
    };
  try {
    await (
      await service(AccountService)
    ).deleteSelf({ id: viewer.id, platformRole: viewer.platformRole });
  } catch (err) {
    if (err instanceof TeamError) return { error: err.message };
    logError("[oxyn] could not delete account", err);
    return {
      error:
        "Something went wrong just now. Nothing was deleted. Please try again.",
    };
  }
  // Sessions went with the account (cascade); clear the cookies so the browser forgets them too.
  await clearAuthCookies();
  redirect("/login?deleted=1");
}
