import { NextResponse } from "next/server";
import { PaymentError } from "@/server/payments/gateway";
import { DodoWebhook, dodoHandlers } from "@/server/payments/dodo";
import { getRepositories } from "@/server/repositories";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Dodo Payments calls this when a payment, refund or subscription changes. Set DODO_WEBHOOK_SECRET (the endpoint's
 * signing secret) and add https://<your-app>/api/payments/dodo/webhook in the Dodo dashboard.
 * The signature is checked over the raw body first; nothing is read or saved before it passes. An event we can't tie
 * to one of our organizations is acknowledged and ignored. Answers 2xx for anything handled or ignored so Dodo stops retrying.
 */
export async function POST(req: Request) {
  const secret = process.env.DODO_WEBHOOK_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "Not found" }, { status: 404, headers: NO_STORE });
  const body = await req.text();
  if (body.length > 1_000_000) return NextResponse.json({ error: "Too large" }, { status: 413, headers: NO_STORE });
  const headers = Object.fromEntries([...req.headers.entries()].map(([k, v]) => [k.toLowerCase(), v]));
  try {
    const store = (await getRepositories()).payments;
    const result = await new DodoWebhook(store, secret).handle({ body, headers }, dodoHandlers(store));
    return NextResponse.json({ result }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof PaymentError && err.code === "bad_signature") return NextResponse.json({ error: "Bad signature" }, { status: 400, headers: NO_STORE });
    console.error("[dodo] webhook failed", err);
    // A 5xx makes Dodo try again later.
    return NextResponse.json({ error: "Could not handle it" }, { status: 500, headers: NO_STORE });
  }
}
