import { hasConsentClient } from "@/lib/client/consent";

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
  }
}

export function calmNow(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const once = new Map<string, unknown>();
export function readOnce<T>(key: string): T | null {
  if (!once.has(key)) once.set(key, readStore<T>(key));
  return once.get(key) as T | null;
}
export function commit(key: string, value: unknown) {
  once.delete(key);
  writeStore(key, value);
}
