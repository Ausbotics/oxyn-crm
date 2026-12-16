export const CONSENT_COOKIE = "oxyn_consent";
export const CONSENT_VERSION = 1;
export const CONSENT_MAX_AGE = 31_536_000;
export const CONSENT_EVENT = "oxyn-consent";
/**
 * Set when someone closes the banner with × without choosing. Strictly necessary (it only remembers that the
 * banner was dismissed), holds no choice, and expires after a day, when the banner asks again.
 */
export const CONSENT_SNOOZE_COOKIE = "oxyn_consent_later";
export const CONSENT_SNOOZE_MAX_AGE = 86_400;

export type ConsentCategory = "necessary" | "preferences" | "analytics";
export type Consent = { preferences: boolean; analytics: boolean };

export function parseConsent(raw: string | undefined | null): Consent | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(decodeURIComponent(raw)) as { v?: unknown; p?: unknown; a?: unknown };
    if (v.v !== CONSENT_VERSION) return null;
    return { preferences: v.p === 1, analytics: v.a === 1 };
  } catch {
    return null;
  }
}

export function serializeConsent(c: Consent): string {
  return encodeURIComponent(JSON.stringify({ v: CONSENT_VERSION, p: c.preferences ? 1 : 0, a: c.analytics ? 1 : 0 }));
}

export function allows(consent: Consent | null, category: ConsentCategory): boolean {
  if (category === "necessary") return true;
  if (!consent) return false;
  return category === "preferences" ? consent.preferences : consent.analytics;
}

export const PREFERENCE_COOKIES = ["oxyn_theme", "oxyn_side"] as const;
export const PREFERENCE_STORAGE_PREFIX = "oxyn_";
