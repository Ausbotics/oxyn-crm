import "server-only";
import type { WeekRow } from "@/lib/goals";
import { service } from "@/server/services/base";
import { GameService } from "@/server/services/game.service";

/**
 * Everything the Home page's week chart, race card and today's goals need: every active member's emails of
 * this organization from the last 8 days, plus your held leads from the last 2 days
 * (GameService.homeWeek). The browser then picks out "today" in your own time zone.
 */
export async function loadHomeWeek(me: { id: string; orgId: string }): Promise<{ rows: WeekRow[]; leadTimes: string[] }> {
  return (await service(GameService)).homeWeek({ userId: me.id, orgId: me.orgId });
}
