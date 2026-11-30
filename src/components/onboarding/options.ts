// The choices shown in onboarding and in Settings. These mirror the lists in src/lib/user-settings.ts
// (copied here so the screens never pull server code into the browser).
export const DAY_CHOICES = [2, 3, 5, 7] as const;
export const GOAL_CHOICES = [
  { n: 2, label: "Easy" },
  { n: 3, label: "Steady" },
  { n: 5, label: "Busy" },
  { n: 10, label: "All in" },
] as const;
export const THEME_CHOICES = [
  { value: "light", title: "Light" },
  { value: "dark", title: "Dark" },
  { value: "system", title: "Match my device" },
] as const;

export type Settings = {
  name: string;
  followUpAuto: boolean;
  followUpDays: number;
  dailyGoal: number;
};
