import { NextResponse, type NextRequest } from "next/server";

const dev = process.env.NODE_ENV !== "production";

/**
 * Per-request nonce CSP (see node_modules/next/dist/docs/app/guides/content-security-policy.md).
 * Next reads the nonce from the request's CSP header and stamps it on its own scripts;
 * 'strict-dynamic' lets those nonced scripts load the rest of the app's chunks.
 */
function contentSecurityPolicy(nonce: string): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "media-src 'self'",
    `connect-src 'self'${dev ? " ws: wss:" : ""}`,
    "manifest-src 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
  ].join("; ");
}

export function proxy(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = contentSecurityPolicy(nonce);

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  let res: NextResponse;
  if (req.nextUrl.pathname === "/") {
    const hasSession =
      req.cookies.has("oxyn.session_token") || req.cookies.has("__Secure-oxyn.session_token");
    res = hasSession
      ? NextResponse.next({ request: { headers: requestHeaders } })
      : NextResponse.rewrite(new URL("/welcome", req.url), { request: { headers: requestHeaders } });
  } else {
    res = NextResponse.next({ request: { headers: requestHeaders } });
  }
  res.headers.set("Content-Security-Policy", csp);
  return res;
}

// Paths excluded here get a static CSP from next.config.ts instead (keep the two lists in sync).
export const config = {
  matcher: [
    // "/" always runs (logged-out visitors are rewritten to /welcome, prefetches included).
    "/",
    {
      source: "/((?!api/|_next/static/|_next/image|favicon.ico|brand/|fonts/|landing/).+)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
