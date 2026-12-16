"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { service } from "@/server/services/base";
import { UserSettingsService } from "@/server/services/user-settings.service";
import { getAuth } from "@/server/auth/auth";
import { getRepositories } from "@/server/repositories";
import { logError } from "@/lib/log";
import { limitAttempts } from "@/server/auth/rate-limit";
import { requireUser } from "@/lib/auth";
import { hasConsent } from "@/lib/consent-server";
import { isEmail } from "@/lib/format";
import { THEME_COOKIE } from "@/lib/theme";
import { settingsSchema } from "@/lib/user-settings";
import type { NotifyPrefs } from "@/domain/types";

import { env } from "@/env";
export type SettingsState = { error?: string; field?: string; saved?: number };

export async function saveSettings(_prev: SettingsState, form: FormData): Promise<SettingsState> {
  const user = await requireUser();
  if (!form.has("name")) form.set("name", user.name);
  const parsed = settingsSchema(form);
  if (!parsed.ok) return { error: parsed.error, field: parsed.field };
  const { name, ...prefs } = parsed.value;
  await (await service(UserSettingsService)).saveSettings(user.id, name, prefs);
  revalidatePath("/", "layout");
  return { saved: Date.now() };
}

export async function completeOnboarding(form: FormData) {
  const user = await requireUser();
  const parsed = settingsSchema(form);
  if (!parsed.ok) redirect("/onboarding");
  const theme = form.get("theme");
  const jar = await cookies();
  if (!(await hasConsent("preferences"))) {
  } else if (theme === "light" || theme === "dark") {
    jar.set(THEME_COOKIE, theme, { path: "/", maxAge: 31_536_000, sameSite: "lax", secure: env.isProd });
  } else {
    jar.delete(THEME_COOKIE);
  }
  const { name, ...prefs } = parsed.value;
  await (await service(UserSettingsService)).completeOnboarding(user.id, name, prefs);
  revalidatePath("/", "layout");
  redirect("/?welcome=1");
}

export type ProfileState = { error?: string; field?: string; saved?: number };

export async function saveProfile(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const user = await requireUser();
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!name) return { error: "Enter your name.", field: "name" };
  if (name.length > 80) return { error: "Keep your name under 80 characters.", field: "name" };
  if (!isEmail(email)) return { error: "That email address doesn't look right.", field: "email" };
  const users = await service(UserSettingsService);
  const changingEmail = email !== user.email.toLowerCase();
  if (changingEmail) {
    const password = String(form.get("current") ?? "");
    if (!password) return { error: "Type your password to change your email.", field: "current" };
    if (!(await limitAttempts(`email-change|${user.id}`, { window: 15 * 60, max: 5 })).allowed) {
      return { error: "Too many tries in a row. Wait a few minutes, then try again.", field: "current" };
    }
    const right = await (await getAuth()).api.verifyPassword({ headers: await headers(), body: { password } }).then(() => true, () => false);
    if (!right) return { error: "That isn't your password. Try typing it again.", field: "current" };
    if (await users.emailTaken(email, user.id)) return { error: "Someone else already uses that email address.", field: "email" };
  }
  await users.updateProfile(user.id, { name, email });
  if (changingEmail) {
    await (await getAuth()).api.revokeOtherSessions({ headers: await headers() }).catch((err) => logError("[oxyn] could not sign out other sessions", err));
    await (await getRepositories()).audit
      .record({ orgId: null, actorId: user.id, action: "auth.email_change", targetType: "user", targetId: user.id })
      .catch((err) => logError("[oxyn] could not record the email change", err));
  }
  revalidatePath("/", "layout");
  return { saved: Date.now() };
}

const PREF_KEYS = ["followUps", "leads", "team", "shares", "sounds"] as const;

export async function saveNotifyPrefs(prefs: Record<string, boolean>): Promise<void> {
  const user = await requireUser();
  const clean: NotifyPrefs = {};
  for (const k of PREF_KEYS) clean[k] = prefs[k] === true;
  await (await service(UserSettingsService)).setNotifyPrefs(user.id, clean);
  revalidatePath("/settings");
}

export async function showGuidesAgain(): Promise<void> {
  const user = await requireUser();
  await (await service(UserSettingsService)).resetGuides(user.id);
}
