export const GUIDE_KEYS = [
  "home",
  "email-detail",
  "leads",
  "insights",
  "leaderboard",
  "profile",
  "team",
  "shares",
  "notifications",
  "settings",
  "admin",
] as const;

export type GuideKey = (typeof GUIDE_KEYS)[number];

export const isGuideKey = (k: string): k is GuideKey => (GUIDE_KEYS as readonly string[]).includes(k);
