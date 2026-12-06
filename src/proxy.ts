import { NextResponse, type NextRequest } from "next/server";

export function proxy(req: NextRequest) {
  const hasSession =
    req.cookies.has("oxyn.session_token") || req.cookies.has("__Secure-oxyn.session_token");
  if (!hasSession) return NextResponse.rewrite(new URL("/welcome", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/"] };
