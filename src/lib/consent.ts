/*
 * Cookie choices, in one place. Works on the server and in the browser (no imports from either).
 *
 * The choice is stored in one first-party cookie, `oxyn_consent`, for 12 months. Its value is a small
 * piece of JSON: { v: version, p: preferences (1 or 0), a: analytics (1 or 0) }.
 * "Necessary" (the sign-in cookie) is always on and is not stored: it cannot be turned off.
 * If CONSENT_VERSION goes up (for example when a new kind of storage is added), everyone is asked again.
 */

export const CONSENT_COOKIE = "oxyn_consent";
export const CONSENT_VERSION = 1;
export const CONSENT_MAX_AGE = 31_536_000; // 12 months, in seconds
export const CONSENT_EVENT = "oxyn-consent";

export type ConsentCategory = "necessary" | "preferences" | "analytics";
export type Consent = { preferences: boolean; analytics: boolean };

/** Reads the cookie's raw value. Returns null when there is no valid choice for this version. */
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

/** Is this kind of storage allowed? Necessary always is; the others only after a "yes". No choice yet means no. */
export function allows(consent: Consent | null, category: ConsentCategory): boolean {
  if (category === "necessary") return true;
  if (!consent) return false;
  return category === "preferences" ? consent.preferences : consent.analytics;
}

/** Everything the preferences category covers, so declining can clean it up. */
export const PREFERENCE_COOKIES = ["ot_theme", "ot_side"] as const;
export const PREFERENCE_STORAGE_PREFIX = "ot_";
