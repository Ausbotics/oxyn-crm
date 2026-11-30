"use client";

import { useSyncExternalStore } from "react";
import {
  allows,
  CONSENT_COOKIE,
  CONSENT_EVENT,
  CONSENT_MAX_AGE,
  parseConsent,
  PREFERENCE_COOKIES,
  PREFERENCE_STORAGE_PREFIX,
  serializeConsent,
  type Consent,
  type ConsentCategory,
} from "@/lib/consent";

function rawCookie(): string {
  try {
    const m = document.cookie.split("; ").find((c) => c.startsWith(`${CONSENT_COOKIE}=`));
    return m ? m.slice(CONSENT_COOKIE.length + 1) : "";
  } catch {
    return "";
  }
}

/** The saved choice in this browser, or null if none. */
export function readConsent(): Consent | null {
  return parseConsent(rawCookie());
}

/** Browser side "may I store this?". Falls back to "no" when there is no choice or no cookies. */
export function hasConsentClient(category: ConsentCategory): boolean {
  return allows(readConsent(), category);
}

/** Saves the choice for 12 months, tidies up anything that is no longer allowed, and tells the page. */
export function saveConsent(c: Consent) {
  try {
    const secure = window.location.protocol === "https:" ? "; secure" : "";
    document.cookie = `${CONSENT_COOKIE}=${serializeConsent(c)}; path=/; max-age=${CONSENT_MAX_AGE}; samesite=lax${secure}`;
    if (!c.preferences) forgetPreferences();
  } catch {
    /* cookies blocked: the page works, we will just ask again next time */
  }
  window.dispatchEvent(new Event(CONSENT_EVENT));
}

/** Removes the preference cookies and remembered celebrations. The sign-in cookie is never touched. */
function forgetPreferences() {
  for (const name of PREFERENCE_COOKIES) document.cookie = `${name}=; path=/; max-age=0; samesite=lax`;
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(PREFERENCE_STORAGE_PREFIX)) keys.push(k);
    }
    keys.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    /* storage blocked: nothing to remove */
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(CONSENT_EVENT, cb);
  return () => window.removeEventListener(CONSENT_EVENT, cb);
}

/** React hook: the current choice, updating when it changes. Null on the server and before a choice. */
export function useConsent(): Consent | null {
  const raw = useSyncExternalStore(subscribe, rawCookie, () => "");
  return parseConsent(raw);
}
