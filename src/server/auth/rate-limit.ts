import "server-only";
import { createHash } from "node:crypto";
import { getRepositories } from "@/server/repositories";
import type { RateLimitRepository } from "@/server/repositories/contracts/auth";
import { env } from "@/env";
import { logError } from "@/lib/log";
export type RateRule = { window: number; max: number };
export type RateVerdict = { allowed: boolean; retryAfter: number | null };

const PREFIX = "rate-limit:";

export function databaseRateLimit(counters: RateLimitRepository) {
  return {
    async consume(key: string, rule: RateRule): Promise<RateVerdict> {
      try {
        const id = PREFIX + createHash("sha256").update(key).digest("hex");
        const { count, secondsLeft } = await counters.hit(id, rule.window);
        if (Math.random() < 0.01) await counters.purgeEnded(PREFIX);
        if (count <= rule.max) return { allowed: true, retryAfter: null };
        return { allowed: false, retryAfter: Math.max(1, secondsLeft) };
      } catch (err) {
        logError("[oxyn] rate limit counter failed", err);
        return { allowed: true, retryAfter: null };
      }
    },
  };
}

export async function limitAttempts(
  key: string,
  rule: RateRule,
): Promise<RateVerdict> {
  if (!env.isProd) return { allowed: true, retryAfter: null };
  return databaseRateLimit((await getRepositories()).rateLimits).consume(
    key,
    rule,
  );
}
