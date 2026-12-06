"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { service } from "@/server/services/base";
import { NotificationService } from "@/server/services/notification.service";

export async function markNoticeRead(id: string): Promise<void> {
  const user = await requireUser();
  const notifications = await service(NotificationService);
  await notifications.markRead(user.id, [id]);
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
