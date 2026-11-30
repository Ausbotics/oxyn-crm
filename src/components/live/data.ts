import "server-only";
import { cache } from "react";
import { service } from "@/server/services/base";
import { GameService, type LiveState } from "@/server/services/game.service";

export type { LiveState } from "@/server/services/game.service";

/**
 * The race place, last week's medal and today's lead times, for one organization.
 * Wrapped in cache() so a page that asks again in the same request shares the result. No writes.
 */
export const getLiveState = cache(async (userId: string, orgId: string): Promise<LiveState> => (await service(GameService)).live({ userId, orgId }));
