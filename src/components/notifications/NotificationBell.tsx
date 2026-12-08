import { toItem } from "@/lib/notifications";
import { getRepositories } from "@/server/repositories";
import { BellMenu } from "./BellMenu";

export async function NotificationBell({ userId, orgId, sounds }: { userId: string; orgId: string; sounds: boolean }) {
  const { notifications } = await getRepositories();
  const [unread, rows] = await Promise.all([notifications.unreadCount(userId, orgId), notifications.list(userId, { orgId, limit: 10 })]);
  return <BellMenu unread={unread} items={rows.map(toItem)} sounds={sounds} />;
}
