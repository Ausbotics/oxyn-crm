import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@/env";

const digest = (v: string) => createHash("sha256").update(v).digest();

/** True when the request carries `Authorization: Bearer <CRON_SECRET>`. */
export function cronAllowed(req: Request): boolean {
  const secret = env.cronSecret;
  if (!secret) {
    console.error("[oxyn] CRON_SECRET is not set, so scheduled runs are switched off");
    return false;
  }
  return timingSafeEqual(digest(req.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`));
}
