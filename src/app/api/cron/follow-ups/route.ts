import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sendMorningLists } from "@/lib/morning-reminder";
import { logError } from "@/lib/log";
import { getRepositories } from "@/server/repositories";

import { env } from "@/env";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "no-store" };

function sameSecret(given: string, expected: string): boolean {
  const digest = (v: string) => createHash("sha256").update(v).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

export async function GET(req: Request) {
  const secret = env.cronSecret;
  if (!secret) console.error("[oxyn] CRON_SECRET is not set, so the daily follow-up run is switched off");
  if (!secret || !sameSecret(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Not allowed" }, { status: 401, headers: NO_STORE });
  }
  const r = await sendMorningLists();
  const upkeep = await dailyUpkeep();
  return NextResponse.json(
    {
      upkeep,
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

/**
 * Data retention and token hygiene, once a day with the morning run: delete what is past its retention
 * period (see RETENTION_DAYS) and encrypt link tokens stored before encryption existed. A failure here is
 * logged and never stops the morning lists.
 */
async function dailyUpkeep() {
  try {
    const repos = await getRepositories();
    const purged = await repos.maintenance.purgeExpired();
    const tokensProtected = await repos.maintenance.protectLegacyTokens(500);
    return { purged, tokensProtected };
  } catch (err) {
    logError("[oxyn] daily upkeep failed", err);
    return { error: "upkeep failed" };
  }
}
