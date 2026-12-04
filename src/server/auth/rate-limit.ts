import "server-only";
import { createHash } from "node:crypto";
import { getRepositories } from "@/server/repositories";
import type { RateLimitRepository } from "@/server/repositories/contracts/auth";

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
export function databaseRateLimit(counters: RateLimitRepository) {
  return {
    async consume(key: string, rule: RateRule): Promise<RateVerdict> {
      try {
        const id = PREFIX + createHash("sha256").update(key).digest("hex");
        const { count, secondsLeft } = await counters.hit(id, rule.window);
        // Now and then, tidy away counters that ended more than a day ago.
        if (Math.random() < 0.01) await counters.purgeEnded(PREFIX);
        if (count <= rule.max) return { allowed: true, retryAfter: null };
        return { allowed: false, retryAfter: Math.max(1, secondsLeft) };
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
  return databaseRateLimit((await getRepositories()).rateLimits).consume(key, rule);
}
