import "server-only";
import type { WeekRow } from "@/lib/goals";
import { service } from "@/server/services/base";
import { GameService } from "@/server/services/game.service";

export async function loadHomeWeek(me: { id: string; orgId: string }): Promise<{ rows: WeekRow[]; leadTimes: string[] }> {
  return (await service(GameService)).homeWeek({ userId: me.id, orgId: me.orgId });
}
