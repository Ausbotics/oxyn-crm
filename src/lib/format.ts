import type { EmailStatus } from "@/domain/types";

export const STATUS_LABEL: Record<EmailStatus, string> = {
  draft: "Not sent yet",
  sent: "Sent",
};

export const STATUS_TAG: Record<EmailStatus, string> = {
  draft: "t-draft",
  sent: "t-none",
};

export function iso(d: Date | string | null | undefined): string | null {
  if (!d) return null;
  const date = d instanceof Date ? d : new Date(d);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function percent(part: number, whole: number): string {
  if (!whole) return "—";
  return `${Math.round((part / whole) * 100)}%`;
}

/** A short, human name for the app or device behind a user agent. */
export function deviceName(ua: string | null | undefined): string {
  if (!ua) return "Unknown device";
  if (/Outlook|ms-office|Microsoft Office/i.test(ua)) return "Outlook";
  if (/iPhone|iPad/i.test(ua)) return "iPhone or iPad";
  if (/Android/i.test(ua)) return "Android";
  if (/Macintosh/i.test(ua)) return "Mac";
  if (/Windows/i.test(ua)) return "Windows";
  if (/bot|crawler|scanner|proofpoint|mimecast|barracuda/i.test(ua)) return "Security scanner";
  return "Unknown device";
}

export function normaliseUrl(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;
  const withScheme = /^https?:\/\//i.test(s) ? s : `https://${s}`;
  try {
    const u = new URL(withScheme);
    return u.hostname.includes(".") ? u.toString() : null;
  } catch {
    return null;
  }
}

/** The longest address that can exist (RFC 5321). */
export const MAX_EMAIL_LENGTH = 254;

/**
 * Looks like name@site.tld. The length is checked first on purpose: the pattern is slow (it backtracks) on a very
 * long string of dots, so a 1 MB "address" typed into a form or put in a CSV cell could keep the server busy for minutes.
 */
export function isEmail(s: string): boolean {
  return s.length <= MAX_EMAIL_LENGTH && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}
