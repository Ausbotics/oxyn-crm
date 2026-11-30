"use server";

/** Signing out, going back from "viewing as", and changing your own password. */

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getAuth } from "@/server/auth/auth";
import { text } from "./action-helpers";

/**
 * Belt and braces after Better Auth's own sign-out: expire every sign-in cookie the browser sent
 * (secure and plain names, session_token, the 60 second session_data cache and its chunks), so a
 * leftover copy can never keep someone signed in or make "/" think they still are.
 */
async function clearAuthCookies() {
  try {
    const store = await cookies();
    const secure = process.env.NODE_ENV === "production";
    for (const { name } of store.getAll()) {
      if (!/^(__Secure-)?openrate\./.test(name)) continue;
      store.set(name, "", { path: "/", maxAge: 0, expires: new Date(0), httpOnly: true, sameSite: "lax", secure: secure || name.startsWith("__Secure-") });
    }
  } catch (err) {
    console.error("[openrate] could not clear sign-in cookies", err);
  }
}

/** Ends the session in Better Auth (row + cookies) and then clears any cookie left behind. */
async function endSession() {
  const auth = await getAuth();
  await auth.api.signOut({ headers: await headers() }).catch((err) => console.error("[openrate] sign-out failed", err));
  await clearAuthCookies();
}

/** Signs out. A form may send "next" (one of our own pages) to go there afterwards, like back to an invite link. */
export async function logout(form?: FormData) {
  await endSession();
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
    await endSession();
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

