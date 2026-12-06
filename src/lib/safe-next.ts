const HOME = "http://oxyn.invalid";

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
