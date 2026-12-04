import { and, eq, like, lt, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { authVerifications } from "@/db/schema";
import type { RateLimitRepository, ResetLinkRepository } from "../contracts/auth";

/**
 * Better Auth keeps each reset link as a row in auth_verifications:
 * identifier "reset-password:<token>", value = the person's id.
 */
export class DrizzleResetLinkRepository implements ResetLinkRepository {
  constructor(private readonly db: Db) {}

  async dropForUser(userId: string): Promise<void> {
    await this.db.delete(authVerifications).where(and(like(authVerifications.identifier, "reset-password:%"), eq(authVerifications.value, userId)));
  }
}

/** Counters borrow the auth_verifications table (no new table): one row per counter. */
export class DrizzleRateLimitRepository implements RateLimitRepository {
  constructor(private readonly db: Db) {}

  async hit(id: string, windowSeconds: number): Promise<{ count: number; secondsLeft: number }> {
    // The window is a whole number of seconds we chose in code, never anything from a request.
    const span = sql.raw(`interval '${Math.max(1, Math.trunc(windowSeconds))} seconds'`);
    // One statement, so two tries at the same moment can't both read the same old count.
    const [row] = await this.db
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
    return { count: Number(row.count), secondsLeft: Number(row.left) };
  }

  async purgeEnded(idPrefix: string): Promise<void> {
    await this.db.delete(authVerifications).where(and(like(authVerifications.id, `${idPrefix}%`), lt(authVerifications.expiresAt, sql`now() - interval '1 day'`)));
  }
}
