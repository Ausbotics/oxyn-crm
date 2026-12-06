import { toItem } from "@/lib/notifications";
import { getRepositories } from "@/server/repositories";
import { BellMenu } from "./BellMenu";

export async function NotificationBell({ userId, orgId }: { userId: string; orgId: string }) {
  const { notifications, users } = await getRepositories();
  const [unread, rows, user] = await Promise.all([
    notifications.unreadCount(userId, orgId),
    notifications.list(userId, { orgId, limit: 10 }),
    users.findById(userId),
  ]);
  return <BellMenu unread={unread} items={rows.map(toItem)} sounds={user?.notifyPrefs.sounds === true} />;
}
