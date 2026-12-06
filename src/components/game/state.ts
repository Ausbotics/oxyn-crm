import "server-only";
import { cache } from "react";
import { service } from "@/server/services/base";
import { GameService, type BoardPlace, type GameState } from "@/server/services/game.service";

export type { GameState } from "@/server/services/game.service";

export const getGameState = cache(async (userId: string, orgId: string): Promise<GameState> => (await service(GameService)).myGame({ userId, orgId }));

export async function getBoardPlace(userId: string, orgId: string): Promise<BoardPlace> {
  return (await service(GameService)).boardPlace({ userId, orgId });
}
