import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { toItem } from "@/lib/notifications";
import { getRepositories } from "@/server/repositories";

export const dynamic = "force-dynamic";

/** The signed-in person's unread count and latest notices, for the bell. Only their own, in the current organization. */
export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ unread: 0, items: [] }, { status: 401, headers: { "cache-control": "no-store" } });
  const { notifications } = await getRepositories();
  const [unread, rows] = await Promise.all([
    notifications.unreadCount(user.id, user.orgId),
    notifications.list(user.id, { orgId: user.orgId, limit: 10 }),
  ]);
  return NextResponse.json({ unread, items: rows.map(toItem) }, { headers: { "cache-control": "no-store" } });
}
