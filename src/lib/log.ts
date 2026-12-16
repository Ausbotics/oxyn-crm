// Safe error logging. Raw error objects can carry personal data: drizzle's
// DrizzleQueryError puts the query params (names, emails, notes) in its message,
// and pg errors carry `detail` / `where` with row values. These helpers log only
// fields that describe what went wrong, never the data involved.
// Generic on purpose (no "server-only"): usable from route handlers and client error boundaries.

const MAX_MESSAGE = 300;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const PG_SAFE_FIELDS = ["code", "severity", "table", "constraint", "column", "schema", "routine"] as const;

type SafeError = {
  name?: string;
  message?: string;
  query?: string;
  stack?: string;
  cause?: SafeError;
  [field: string]: unknown;
};

function clean(text: string): string {
  const redacted = text.replace(EMAIL, "[email]");
  return redacted.length > MAX_MESSAGE ? `${redacted.slice(0, MAX_MESSAGE)}…` : redacted;
}

function isQueryError(err: object): err is Error & { query: unknown; params: unknown } {
  return "query" in err && "params" in err && err instanceof Error;
}

function describe(err: unknown, depth = 0): SafeError | string {
  if (err === null || err === undefined) return String(err);
  if (typeof err !== "object") return typeof err === "string" ? clean(err) : typeof err;

  const e = err as Record<string, unknown>;
  const out: SafeError = {};
  const ctor = (err as { constructor?: { name?: string } }).constructor?.name;
  if (typeof e.name === "string" && (e.name !== "Error" || !ctor || ctor === "Object")) out.name = e.name;
  else if (ctor && ctor !== "Object") out.name = ctor;

  if (isQueryError(err)) {
    // The message is "Failed query: <sql>\nparams: <values>" -- keep only the SQL text.
    if (typeof err.query === "string") out.query = clean(err.query);
  } else if (typeof e.message === "string") {
    out.message = clean(e.message);
  }

  for (const field of PG_SAFE_FIELDS) {
    const v = e[field];
    if (typeof v === "string" || typeof v === "number") out[field] = typeof v === "string" ? clean(v) : v;
  }

  if (process.env.NODE_ENV !== "production" && typeof e.stack === "string") {
    // Drop the first line: it repeats the (possibly unsafe) message.
    out.stack = e.stack.split("\n").slice(1).join("\n");
  }

  if (e.cause !== undefined && depth < 3) {
    const cause = describe(e.cause, depth + 1);
    out.cause = typeof cause === "string" ? { message: cause } : cause;
  }
  return out;
}

/** The loggable, data-free shape of an error. */
export function safeError(err: unknown): SafeError | string {
  return describe(err);
}

export function logError(context: string, err?: unknown): void {
  if (err === undefined) console.error(context);
  else console.error(context, describe(err));
}

export function logWarn(context: string, err?: unknown): void {
  if (err === undefined) console.warn(context);
  else console.warn(context, describe(err));
}
