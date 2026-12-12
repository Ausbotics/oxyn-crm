import { after, NextResponse } from "next/server";
import { PaymentError } from "@/server/payments/gateway";
import { DodoWebhook, dodoHandlers } from "@/server/payments/dodo";
import { getRepositories } from "@/server/repositories";
import { logError, logWarn } from "@/lib/log";

import { env } from "@/env";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const KEEP_EVENT_IDS_MS = 30 * 24 * 60 * 60 * 1000;

export async function POST(req: Request) {
  const secret = env.dodo.webhookSecret;
  if (!secret) return NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE });
  const body = await req.text();
  if (body.length > 1_000_000) return NextResponse.json({ error: "Too large" }, { status: 413, headers: NO_STORE });
  const headers = Object.fromEntries([...req.headers.entries()].map(([k, v]) => [k.toLowerCase(), v]));
  try {
    const store = (await getRepositories()).payments;
    const result = await new DodoWebhook(store, secret).handle({ body, headers }, dodoHandlers);
    if (Math.random() < 0.01) {
      after(() => store.purgeWebhookEvents(new Date(Date.now() - KEEP_EVENT_IDS_MS)).then(() => undefined, (e) => logError("[dodo] couldn't purge old webhook ids", e)));
    }
    return NextResponse.json({ result }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof PaymentError && err.code === "bad_signature") return NextResponse.json({ error: "Bad signature" }, { status: 400, headers: NO_STORE });
    if (err instanceof PaymentError && err.code === "retry_later") logWarn("[dodo] webhook sent back for a retry", err);
    else logError("[dodo] webhook failed", err);
    return NextResponse.json({ error: "Could not handle it" }, { status: 500, headers: NO_STORE });
  }
}
