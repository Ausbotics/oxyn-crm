import { NextResponse, type NextRequest } from "next/server";
import { service } from "@/server/services/base";
import { OldLinkService } from "@/server/services/old-link.service";

export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow" };

function webTarget(saved: string): URL | null {
  try {
    const u = new URL(saved);
    return (u.protocol === "https:" || u.protocol === "http:") && !u.username && !u.password ? u : null;
  } catch {
    return null;
  }
}

export async function GET(_req: NextRequest, ctx: { params: Promise<{ token: string; link: string }> }) {
  const { token, link } = await ctx.params;
  const position = /^\d{1,5}$/.test(link) ? Number.parseInt(link, 10) : 0;

  const saved = position > 0 ? await (await service(OldLinkService)).findLink(token, position) : null;
  const target = saved ? webTarget(saved.url) : null;
  if (!target) {
    return new NextResponse("This link is no longer available.", {
      status: 404,
      headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return NextResponse.redirect(target, { status: 302, headers: HEADERS });
}
