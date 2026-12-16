import "server-only";
import { getAuth } from "./auth";

/**
 * OAuth discovery documents for MCP clients live at the site root (/.well-known/...), outside /api/auth, so these
 * routes hand the request to Better Auth, whose OAuth plugins answer for those paths. Public and cacheable briefly.
 */
export async function wellKnown(req: Request): Promise<Response> {
  if (req.method !== "GET" && req.method !== "HEAD") return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const res = await (await getAuth()).handler(req);
  const out = new Response(res.body, res);
  out.headers.set("Access-Control-Allow-Origin", "*");
  if (res.ok) out.headers.set("Cache-Control", "public, max-age=300");
  return out;
}
