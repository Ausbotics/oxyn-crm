import "server-only";
import { cache } from "react";
import { service } from "@/server/services/base";
import { GameService, type BoardPlace, type GameState } from "@/server/services/game.service";

export type { GameState } from "@/server/services/game.service";

/**
 * A person's points, level, stamp facts and recent send times in one organization (only that organization's
 * emails count). Wrapped in `cache()` so the layout and the page share it within one request.
 */
export const getGameState = cache(async (userId: string, orgId: string): Promise<GameState> => (await service(GameService)).myGame({ userId, orgId }));

/**
 * Where a person stands on the organization's leaderboard (the last 30 days): their place, how many are on
 * the board, and their points. Only for the Results page; the layout never calls it.
 */
export async function getBoardPlace(userId: string, orgId: string): Promise<BoardPlace> {
  return (await service(GameService)).boardPlace({ userId, orgId });
}
