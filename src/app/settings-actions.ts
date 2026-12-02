"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getRepositories } from "@/server/repositories";
import { getAuth } from "@/server/auth/auth";
import { limitAttempts } from "@/server/auth/rate-limit";
import { requireUser } from "@/lib/auth";
import { hasConsent } from "@/lib/consent-server";
import { isEmail } from "@/lib/format";
import { THEME_COOKIE } from "@/lib/theme";
import { settingsSchema } from "@/lib/user-settings";
import type { NotifyPrefs } from "@/domain/types";

export type SettingsState = { error?: string; field?: string; saved?: number };

/** Saves the settings page. Returns { saved } (a time stamp, so the page can show "Saved") or { error, field }. */
export async function saveSettings(_prev: SettingsState, form: FormData): Promise<SettingsState> {
  const user = await requireUser();
  // The follow-ups tab has no name box: keep the name as it is.
  if (!form.has("name")) form.set("name", user.name);
  const parsed = settingsSchema(form);
  if (!parsed.ok) return { error: parsed.error, field: parsed.field };
  const { name, ...prefs } = parsed.value;
  const { users } = await getRepositories();
  await users.updateProfile(user.id, { name });
  await users.updateSettings(user.id, prefs);
  revalidatePath("/", "layout");
  return { saved: Date.now() };
}

/** Finishes the first-time setup: theme cookie, settings and "done" in one update, then on to the app. */
export async function completeOnboarding(form: FormData) {
  const user = await requireUser();
  const parsed = settingsSchema(form);
  if (!parsed.ok) redirect("/onboarding");
  const theme = form.get("theme");
  const jar = await cookies();
  // Same cookie the theme switch in the menu writes: "system" simply has no cookie.
  if (!(await hasConsent("preferences"))) {
    // No "yes" to remembered settings: the choice is not stored. The page still uses the default.
  } else if (theme === "light" || theme === "dark") {
    jar.set(THEME_COOKIE, theme, { path: "/", maxAge: 31_536_000, sameSite: "lax", secure: process.env.NODE_ENV === "production" });
  } else {
    jar.delete(THEME_COOKIE);
  }
  const { name, ...prefs } = parsed.value;
  const { users } = await getRepositories();
  await users.updateProfile(user.id, { name });
  await users.updateSettings(user.id, prefs);
  await users.markOnboarded(user.id);
  revalidatePath("/", "layout");
  redirect("/?welcome=1");
}

/* ---------- Settings page: profile, notifications, guides ---------- */

export type ProfileState = { error?: string; field?: string; saved?: number };

/** Saves the person's name and sign-in email. */
export async function saveProfile(_prev: ProfileState, form: FormData): Promise<ProfileState> {
  const user = await requireUser();
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!name) return { error: "Enter your name.", field: "name" };
  if (name.length > 80) return { error: "Keep your name under 80 characters.", field: "name" };
  if (!isEmail(email)) return { error: "That email address doesn't look right.", field: "email" };
  const { users } = await getRepositories();
  const changingEmail = email !== user.email.toLowerCase();
  if (changingEmail) {
    // The email is the key to the account (and what an invitation is matched on): it can't be swapped from
    // a screen someone left signed in. Same rule as changing the password.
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
  // Any other screen still signed in under the old email is signed out.
  if (changingEmail) await (await getAuth()).api.revokeOtherSessions({ headers: await headers() }).catch((err) => console.error("[openrate] could not sign out other sessions", err));
  revalidatePath("/", "layout");
  return { saved: Date.now() };
}

// Older saved settings may also hold "opens" or "clicks"; they are dropped the next time the person saves.
const PREF_KEYS = ["followUps", "leads", "team", "shares", "sounds"] as const;

/** Saves which notices this person wants (every switch is on unless turned off). */
export async function saveNotifyPrefs(prefs: Record<string, boolean>): Promise<void> {
  const user = await requireUser();
  const clean: NotifyPrefs = {};
  for (const k of PREF_KEYS) clean[k] = prefs[k] === true;
  const { users } = await getRepositories();
  await users.setNotifyPrefs(user.id, clean);
  revalidatePath("/settings");
}

/** "Show page guides again". */
export async function showGuidesAgain(): Promise<void> {
  const user = await requireUser();
  const { users } = await getRepositories();
  await users.resetGuides(user.id);
}
