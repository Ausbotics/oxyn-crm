"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { service } from "@/server/services/base";
import { NotificationService } from "@/server/services/notification.service";

/** Marks one notice as read. Only the person's own notices can change. */
export async function markNoticeRead(id: string): Promise<void> {
  const user = await requireUser();
  const notifications = await service(NotificationService);
  await notifications.markRead(user.id, [id]);
  // Refresh the Notifications page so its rows and counts match what the person already sees.
  revalidatePath("/notifications");
}

export async function markAllNoticesRead(): Promise<void> {
  const user = await requireUser();
  const notifications = await service(NotificationService);
  await notifications.markAllRead(user.id, user.orgId);
  revalidatePath("/notifications");
}

export async function deleteNotice(id: string): Promise<void> {
  const user = await requireUser();
  const notifications = await service(NotificationService);
  await notifications.delete(user.id, id);
  revalidatePath("/notifications");
}
