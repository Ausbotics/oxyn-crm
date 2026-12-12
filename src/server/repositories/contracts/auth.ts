export interface ResetLinkRepository {
  dropForUser(userId: string): Promise<void>;
}

export interface RateLimitRepository {
  hit(
    id: string,
    windowSeconds: number,
  ): Promise<{ count: number; secondsLeft: number }>;
  purgeEnded(idPrefix: string): Promise<void>;
}
