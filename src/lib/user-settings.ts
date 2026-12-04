/*
 * Each person's own settings: their name, how follow-up reminders are made, and their daily goal.
 * The validator is plain code (no extra packages) so the setup screens and the settings page share it.
 */
import { cache } from "react";
import { service } from "@/server/services/base";
import { UserSettingsService } from "@/server/services/user-settings.service";

export type UserSettings = {
  name: string;
  followUpAuto: boolean;
  followUpDays: number;
  dailyGoal: number;
  onboardedAt: Date | null;
};

export const FOLLOW_UP_DAY_CHOICES = [2, 3, 5, 7];
export const DAILY_GOAL_CHOICES = [
  { n: 2, label: "Easy" },
  { n: 3, label: "Steady" },
  { n: 5, label: "Busy" },
  { n: 10, label: "All in" },
];

export const DEFAULT_SETTINGS = { followUpAuto: true, followUpDays: 3, dailyGoal: 3 };

/** This person's settings, looked up once per request (through the user repository). */
export const getSettings = cache(async (userId: string): Promise<UserSettings> => {
  const users = await service(UserSettingsService);
  const [user, prefs] = await Promise.all([users.findUser(userId), users.getPrefs(userId)]);
  if (!user) throw new Error("No such user");
  return { name: user.name, onboardedAt: user.onboardedAt, followUpAuto: prefs.followUpAuto, followUpDays: prefs.followUpDays, dailyGoal: prefs.dailyGoal };
});

export type SettingsInput = Pick<UserSettings, "name" | "followUpAuto" | "followUpDays" | "dailyGoal">;
export type SettingsResult = { ok: true; value: SettingsInput } | { ok: false; error: string; field: string };

function whole(raw: FormDataEntryValue | null, min: number, max: number): number | null {
  if (typeof raw !== "string" || !/^\d+$/.test(raw.trim())) return null;
  const n = Number(raw);
  return n >= min && n <= max ? n : null;
}

/** Checks the settings form. Returns the clean values, or the first problem and the field it belongs to. */
export function settingsSchema(form: FormData): SettingsResult {
  const rawName = form.get("name");
  const name = typeof rawName === "string" ? rawName.trim().replace(/\s+/g, " ") : "";
  if (!name) return { ok: false, error: "Enter your name.", field: "name" };
  if (name.length > 80) return { ok: false, error: "Keep your name under 80 characters.", field: "name" };

  const followUpAuto = form.get("followUpAuto") === "on";

  const followUpDays = whole(form.get("followUpDays"), 1, 30);
  if (followUpDays === null) return { ok: false, error: "Pick a number of days between 1 and 30.", field: "followUpDays" };

  const dailyGoal = whole(form.get("dailyGoal"), 1, 20);
  if (dailyGoal === null) return { ok: false, error: "Pick a daily goal between 1 and 20.", field: "dailyGoal" };

  return { ok: true, value: { name, followUpAuto, followUpDays, dailyGoal } };
}
