
import { env } from "@/env";

type HeaderSource = { get(name: string): string | null };

export function clientIp(h: HeaderSource): string | null {
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim() || null;
  return h.get("x-real-ip") || null;
}

export function baseUrl(h: HeaderSource): string {
  const configured = env.trackBaseUrl;
  if (configured) return configured;
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/**
 * Where the current request came from, for the audit log. Returns nulls outside a request (cron, scripts)
 * instead of throwing.
 */
export async function requestMeta(): Promise<{ ip: string | null; userAgent: string | null }> {
  try {
    const { headers } = await import("next/headers");
    const h = await headers();
    return { ip: clientIp(h), userAgent: h.get("user-agent")?.slice(0, 300) || null };
  } catch {
    return { ip: null, userAgent: null };
  }
}
