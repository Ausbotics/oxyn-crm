import "server-only";
import { cache } from "react";
import { service } from "@/server/services/base";
import { GameService, type LiveState } from "@/server/services/game.service";

export type { LiveState } from "@/server/services/game.service";

export const getLiveState = cache(async (userId: string, orgId: string): Promise<LiveState> => (await service(GameService)).live({ userId, orgId }));
