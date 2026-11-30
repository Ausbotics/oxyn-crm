import { NextResponse, type NextRequest } from "next/server";
import { getRepositories } from "@/server/repositories";

export const dynamic = "force-dynamic";

// GET /c/<token>/<n> — an old link, in an email sent before links stopped being counted.
// It only forwards to the address the sender saved. Nothing about the visit is recorded.
export async function GET(_req: NextRequest, ctx: { params: Promise<{ token: string; link: string }> }) {
  const { token, link } = await ctx.params;
  const position = Number.parseInt(link, 10);

  // Only ever redirect to a URL the sender saved, so this can't be abused as an open redirect.
  const target =
    Number.isInteger(position) && position > 0 && position < 100_000 ? await (await getRepositories()).emails.findLink(token, position) : null;
  if (!target) {
    return new NextResponse("This link is no longer available.", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return NextResponse.redirect(target.url, { status: 302, headers: { "Cache-Control": "no-store" } });
}
