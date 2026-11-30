import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sendMorningLists } from "@/lib/morning-reminder";

export const dynamic = "force-dynamic";

/** Compares without stopping at the first difference, so the secret can't be guessed from timing. */
function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Runs every morning (see vercel.json). Vercel adds the secret by itself when CRON_SECRET is set.
 * Each organization's due follow-ups go to its own Slack channel, and each person gets an in-app notice.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !sameSecret(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  }
  const r = await sendMorningLists();
  return NextResponse.json({
    organizations: r.organizations,
    posted: r.posted,
    people: r.people,
    items: r.items,
    notices: r.notices,
    ...(r.errors.length ? { errors: r.errors } : {}),
  });
}
