import "server-only";
import { createHash } from "node:crypto";
import { and, like, lt, sql } from "drizzle-orm";
import { getDb, type Db } from "@/db";
import { authVerifications } from "@/db/schema";

/**
 * One shared "how many tries so far" counter for sign-in, sign-up, password and invite limits.
 *
 * Better Auth's own counter lives in the memory of one server process. On Vercel every busy moment starts
 * more processes, each with its own empty counter, so a person guessing passwords would get a fresh allowance
 * from each one. This keeps the count in the database instead, so every process sees the same number.
 *
 * It borrows the auth_verifications table (no new table): one row per counter, with a made-up id that starts
 * with "rate-limit:" followed by a hash of the key, so no internet address or email is written down.
 * Fixed window: the first try opens the window, the count rises with each try, and the row resets once the window ends.
 */
export type RateRule = { window: number; max: number };
export type RateVerdict = { allowed: boolean; retryAfter: number | null };

const PREFIX = "rate-limit:";

/** The counter for one key (an address and a path, an email, a person). */
export function databaseRateLimit(db: Db) {
  return {
    async consume(key: string, rule: RateRule): Promise<RateVerdict> {
      try {
        const id = PREFIX + createHash("sha256").update(key).digest("hex");
        // The window is a whole number of seconds we chose in code, never anything from a request.
        const span = sql.raw(`interval '${Math.max(1, Math.trunc(rule.window))} seconds'`);
        // One statement, so two tries at the same moment can't both read the same old count.
        const [row] = await db
          .insert(authVerifications)
          .values({ id, identifier: id, value: "1", expiresAt: sql`now() + ${span}` })
          .onConflictDoUpdate({
            target: authVerifications.id,
            set: {
              value: sql`case when ${authVerifications.expiresAt} <= now() then '1' else (${authVerifications.value}::int + 1)::text end`,
              expiresAt: sql`case when ${authVerifications.expiresAt} <= now() then now() + ${span} else ${authVerifications.expiresAt} end`,
              updatedAt: sql`now()`,
            },
          })
          .returning({
            count: sql<number>`${authVerifications.value}::int`,
            left: sql<number>`ceil(extract(epoch from (${authVerifications.expiresAt} - now())))::int`,
          });
        // Now and then, tidy away counters that ended more than a day ago.
        if (Math.random() < 0.01) {
          await db.delete(authVerifications).where(and(like(authVerifications.id, `${PREFIX}%`), lt(authVerifications.expiresAt, sql`now() - interval '1 day'`)));
        }
        if (Number(row.count) <= rule.max) return { allowed: true, retryAfter: null };
        return { allowed: false, retryAfter: Math.max(1, Number(row.left)) };
      } catch (err) {
        // If the counter itself is down, sign-in still needs the database anyway: don't lock everyone out over it.
        console.error("[openrate] rate limit counter failed", err);
        return { allowed: true, retryAfter: null };
      }
    },
  };
}

/**
 * Counts one try against `key` from server code (a server action). Only on the live site: on your own
 * computer the app may be using the live database, and a counter there could lock you out of it.
 */
export async function limitAttempts(key: string, rule: RateRule): Promise<RateVerdict> {
  if (process.env.NODE_ENV !== "production") return { allowed: true, retryAfter: null };
  return databaseRateLimit(await getDb()).consume(key, rule);
}
