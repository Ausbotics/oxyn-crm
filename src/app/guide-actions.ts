"use server";

import { requireViewer } from "@/lib/auth";
import { isGuideKey } from "@/lib/tours/keys";
import { getRepositories } from "@/server/repositories";

/** The person finished or closed a page overview: don't start it again. */
export async function markGuideSeen(key: string) {
  if (!isGuideKey(key)) return;
  const viewer = await requireViewer();
  await (await getRepositories()).users.markGuideSeen(viewer.id, key);
}

