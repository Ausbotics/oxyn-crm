"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { getAuth } from "@/server/auth/auth";
import { text } from "./action-helpers";

async function clearAuthCookies() {
  try {
    const store = await cookies();
    const secure = process.env.NODE_ENV === "production";
    for (const { name } of store.getAll()) {
      if (!/^(__Secure-)?oxyn\./.test(name)) continue;
      store.set(name, "", { path: "/", maxAge: 0, expires: new Date(0), httpOnly: true, sameSite: "lax", secure: secure || name.startsWith("__Secure-") });
    }
  } catch (err) {
    console.error("[oxyn] could not clear sign-in cookies", err);
  }
}

async function endSession() {
  const auth = await getAuth();
  await auth.api.signOut({ headers: await headers() }).catch((err) => console.error("[oxyn] sign-out failed", err));
  await clearAuthCookies();
}

export async function logout(form?: FormData) {
  await endSession();
  const next = form instanceof FormData ? text(form, "next") : "";
  redirect(safeNext(next, "/login"));
}

export async function stopImpersonating() {
  const auth = await getAuth();
  try {
    await auth.api.stopImpersonating({ headers: await headers() });
  } catch (err) {
    console.error("[oxyn] could not stop viewing as", err);
    await endSession();
    redirect("/login");
  }
  redirect("/admin");
}
