/*
 * Where to go after signing in or out: only ever one of our own pages, never another site.
 * Works on the server and in the browser (no imports from either).
 */

// A made-up address, only used to see where a link would really lead.
const HOME = "http://oxyn.invalid";

/**
 * Returns `next` when it is a path on this site, otherwise `fallback` (or undefined when there is none).
 * "//host", "/\host" and a tab or line break after the first slash all lead to another site in a browser,
 * so the path is checked by reading it the way a browser does instead of by its first two letters.
 */
export function safeNext(next: unknown): string | undefined;
export function safeNext(next: unknown, fallback: string): string;
export function safeNext(next: unknown, fallback?: string): string | undefined {
  if (typeof next !== "string" || next.length > 2048 || !next.startsWith("/") || /[\\\u0000-\u001f\u007f]/.test(next)) return fallback;
  try {
    return new URL(next, HOME).origin === HOME ? next : fallback;
  } catch {
    return fallback;
  }
}
