import { service } from "@/server/services/base";
import { UserSettingsService } from "@/server/services/user-settings.service";
import type { GuideKey } from "./keys";

export async function seenGuide(userId: string, key: GuideKey): Promise<boolean> {
  return (await service(UserSettingsService)).hasSeenGuide(userId, key);
}
