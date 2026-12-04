/** Contracts for the sign-in layer's storage needs. Small and separate, so auth code depends only on what it uses. */

/** Password reset links that are still waiting to be used. */
export interface ResetLinkRepository {
  /** Ends every reset link still waiting for this person. */
  dropForUser(userId: string): Promise<void>;
}

/** Shared attempt counters (one row per counter, same for every server process). */
export interface RateLimitRepository {
  /**
   * Counts one try on the counter `id`. The first try opens a window of `windowSeconds`; later tries raise the
   * count; once the window has ended the counter starts again at 1. One atomic statement.
   * Returns the count including this try and the whole seconds left in the window.
   */
  hit(id: string, windowSeconds: number): Promise<{ count: number; secondsLeft: number }>;
  /** Removes counters whose id starts with `idPrefix` and that ended more than a day ago. */
  purgeEnded(idPrefix: string): Promise<void>;
}
