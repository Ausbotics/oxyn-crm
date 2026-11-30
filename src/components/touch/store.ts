import { hasConsentClient } from "@/lib/client/consent";

/** Tiny helpers for what this browser has already seen. Storage can be blocked, so every call is guarded. */
export function readStore<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as T);
  } catch {
    return null;
  }
}

export function writeStore(key: string, value: unknown) {
  try {
    if (!hasConsentClient("preferences")) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage blocked: the animation simply plays next time too */
  }
}

/** True when the person asked their device for less motion. */
export function calmNow(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Many rows ask "what did this browser see last time?" in the same moment. The first one reads the store and
 * the rest reuse that answer; the component that writes the new answer (after the rows) clears it with `commit`.
 */
const once = new Map<string, unknown>();
export function readOnce<T>(key: string): T | null {
  if (!once.has(key)) once.set(key, readStore<T>(key));
  return once.get(key) as T | null;
}
export function commit(key: string, value: unknown) {
  once.delete(key);
  writeStore(key, value);
}
