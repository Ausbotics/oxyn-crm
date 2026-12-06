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
    const m = document.cookie
      .split("; ")
      .find((c) => c.startsWith(`${CONSENT_COOKIE}=`));
    return m ? m.slice(CONSENT_COOKIE.length + 1) : "";
  } catch {
    return "";
  }
}

export function readConsent(): Consent | null {
  return parseConsent(rawCookie());
}

export function hasConsentClient(category: ConsentCategory): boolean {
  return allows(readConsent(), category);
}

export function saveConsent(c: Consent) {
  try {
    const secure = window.location.protocol === "https:" ? "; secure" : "";
    document.cookie = `${CONSENT_COOKIE}=${serializeConsent(c)}; path=/; max-age=${CONSENT_MAX_AGE}; samesite=lax${secure}`;
    if (!c.preferences) forgetPreferences();
  } catch {}
  window.dispatchEvent(new Event(CONSENT_EVENT));
}

function forgetPreferences() {
  for (const name of PREFERENCE_COOKIES)
    document.cookie = `${name}=; path=/; max-age=0; samesite=lax`;
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(PREFERENCE_STORAGE_PREFIX)) keys.push(k);
    }
    keys.forEach((k) => window.localStorage.removeItem(k));
  } catch {}
}

function subscribe(cb: () => void) {
  window.addEventListener(CONSENT_EVENT, cb);
  return () => window.removeEventListener(CONSENT_EVENT, cb);
}

export function useConsent(): Consent | null {
  const raw = useSyncExternalStore(subscribe, rawCookie, () => "");
  return parseConsent(raw);
}
