import { getRepositories } from "@/server/repositories";
import type { GuideKey } from "./keys";

/** Has this person already seen (finished or closed) the overview for this page? Read on the server, passed to the page's guide. */
export async function seenGuide(userId: string, key: GuideKey): Promise<boolean> {
  const user = await (await getRepositories()).users.findById(userId);
  return Boolean(user?.seenGuides?.includes(key));
}
