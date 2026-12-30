import { NextResponse } from "next/server";
import { cronAllowed } from "@/server/cron-auth";
import { service } from "@/server/services/base";
import { TodoReminderJob } from "@/server/services/todo-reminder.job";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };

/** Emails people their pending todos. Safe to call as often as you like: only reminders that are due go out. */
export async function GET(req: Request) {
  if (!cronAllowed(req)) return NextResponse.json({ error: "Not allowed" }, { status: 401, headers: NO_STORE });
  return NextResponse.json(await (await service(TodoReminderJob)).run(), { headers: NO_STORE });
}
