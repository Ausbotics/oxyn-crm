import { NextResponse, type NextRequest } from "next/server";
import { service } from "@/server/services/base";
import { OldLinkService } from "@/server/services/old-link.service";

export const dynamic = "force-dynamic";

// Never cached, never indexed, and the destination isn't told which link brought the visitor.
const HEADERS = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" };

/** The saved address as a safe web address (http or https, no name:password@ part), else null. */
function webTarget(saved: string): URL | null {
  try {
    const u = new URL(saved);
    return (u.protocol === "https:" || u.protocol === "http:") && !u.username && !u.password ? u : null;
  } catch {
    return null;
  }
}

// GET /c/<token>/<n> — an old link, in an email sent before links stopped being counted.
// It only forwards to the address the sender saved. Nothing about the visit is recorded.
export async function GET(_req: NextRequest, ctx: { params: Promise<{ token: string; link: string }> }) {
  const { token, link } = await ctx.params;
  const position = /^\d{1,5}$/.test(link) ? Number.parseInt(link, 10) : 0;

  // Only ever redirect to a URL the sender saved, so this can't be abused as an open redirect.
  const saved = position > 0 ? await (await service(OldLinkService)).findLink(token, position) : null;
  // A saved address that isn't a plain web address (javascript:, data:, a broken value) is treated as gone.
  const target = saved ? webTarget(saved.url) : null;
  if (!target) {
    return new NextResponse("This link is no longer available.", {
      status: 404,
      headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return NextResponse.redirect(target, { status: 302, headers: HEADERS });
}
