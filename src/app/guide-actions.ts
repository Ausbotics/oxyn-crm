"use server";

import { requireViewer } from "@/lib/auth";
import { isGuideKey } from "@/lib/tours/keys";
import { service } from "@/server/services/base";
import { UserSettingsService } from "@/server/services/user-settings.service";

export async function markGuideSeen(key: string) {
  if (!isGuideKey(key)) return;
  const viewer = await requireViewer();
  await (await service(UserSettingsService)).markGuideSeen(viewer.id, key);
}

