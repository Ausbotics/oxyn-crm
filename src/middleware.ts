import { NextResponse, type NextRequest } from "next/server";

/**
 * Signed-out visitors to "/" see the landing page (/welcome). Signed-in people get their dashboard.
 * This only checks that a session cookie is present; the pages themselves check that it is valid.
 */
export function middleware(req: NextRequest) {
  const hasSession =
    req.cookies.has("openrate.session_token") || req.cookies.has("__Secure-openrate.session_token");
  if (!hasSession) return NextResponse.rewrite(new URL("/welcome", req.url));
  return NextResponse.next();
}

export const config = { matcher: ["/"] };
