/**
 * Every page overview tour has a key. When someone finishes or closes it, the key is saved in
 * users.seen_guides so the overview does not start again. Only keys listed here are accepted.
 * Task guides (started from the Guide button) have no key and never auto-start.
 */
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
