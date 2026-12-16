import type { NextConfig } from "next";

// Pages get a per-request nonce CSP from src/proxy.ts. These are the paths the proxy
// matcher skips (API routes and static files); they serve no inline scripts, so they get
// a fixed policy here. Keep this list in sync with the matcher in src/proxy.ts.
const STATIC_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
].join("; ");
const PROXY_SKIPPED = ["/api/:path*", "/_next/static/:path*", "/_next/image", "/favicon.ico", "/brand/:path*", "/fonts/:path*", "/landing/:path*"];

const SECURITY_HEADERS = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-DNS-Prefetch-Control", value: "off" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), midi=(), display-capture=(), browsing-topics=()",
  },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [
    { source: "/:path*", headers: SECURITY_HEADERS },
    ...PROXY_SKIPPED.map((source) => ({ source, headers: [{ key: "Content-Security-Policy", value: STATIC_CSP }] })),
  ],
  distDir: process.env.NEXT_DIST_DIR || ".next",
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: { "/**": ["./drizzle/**/*"] },
  redirects: async () => [{ source: "/new", destination: "/", permanent: false }],
};

export default nextConfig;
