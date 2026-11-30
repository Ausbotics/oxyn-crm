"use server";

/** Signing out, going back from "viewing as", and changing your own password. */

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getAuth } from "@/server/auth/auth";
import { text } from "./action-helpers";

/** Signs out. A form may send "next" (one of our own pages) to go there afterwards, like back to an invite link. */
export async function logout(form?: FormData) {
  const auth = await getAuth();
  await auth.api.signOut({ headers: await headers() }).catch(() => null);
  const next = form instanceof FormData ? text(form, "next") : "";
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/login");
}

/** Back to the super admin's own account after "viewing as" someone. */
export async function stopImpersonating() {
  const auth = await getAuth();
  try {
    await auth.api.stopImpersonating({ headers: await headers() });
  } catch (err) {
    console.error("[openrate] could not stop viewing as", err);
    await auth.api.signOut({ headers: await headers() }).catch(() => null);
    redirect("/login");
  }
  redirect("/admin");
}

export async function changePassword(form: FormData) {
  await requireUser();
  const current = text(form, "current");
  const next = text(form, "password");
  if (next.length < 8) redirect("/account?error=short");
  const auth = await getAuth();
  try {
    await auth.api.changePassword({ headers: await headers(), body: { currentPassword: current, newPassword: next, revokeOtherSessions: true } });
  } catch {
    redirect("/account?error=current");
  }
  redirect("/account?ok=password");
}

