import { service } from "@/server/services/base";
import { UserSettingsService } from "@/server/services/user-settings.service";
import type { GuideKey } from "./keys";

/** Has this person already seen (finished or closed) the overview for this page? Read on the server, passed to the page's guide. */
export async function seenGuide(userId: string, key: GuideKey): Promise<boolean> {
  return (await service(UserSettingsService)).hasSeenGuide(userId, key);
}
