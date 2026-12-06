import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sendMorningLists } from "@/lib/morning-reminder";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };

function sameSecret(given: string, expected: string): boolean {
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) console.error("[oxyn] CRON_SECRET is not set, so the daily follow-up run is switched off");
  if (!secret || !sameSecret(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Not allowed" }, { status: 401, headers: NO_STORE });
  }
  const r = await sendMorningLists();
  return NextResponse.json(
    {
      organizations: r.organizations,
      posted: r.posted,
      people: r.people,
      items: r.items,
      notices: r.notices,
      personal: r.personal,
      summaries: r.summaries,
      ...(r.errors.length ? { errors: r.errors } : {}),
    },
    { headers: NO_STORE },
  );
}
