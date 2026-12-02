import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";

/**
 * What a page may load or talk to. Everything the app uses lives on its own address (the fonts are
 * downloaded at build time, the demo video and logos are in /public), so each kind of thing is limited to
 * "ourselves": a slipped-in script, image or form can't send anything to another site.
 *  - Next puts small inline scripts in every page (they start the app and hand it the page's data) and the
 *    app styles things inline, so those two still allow 'unsafe-inline'. Giving scripts a one-time code per
 *    request (a nonce) needs a middleware that runs on every page, which is a separate change to test.
 *  - While developing, React needs eval and the page refreshes itself over a websocket, so only then they are allowed.
 *  - Nothing is ever shown in a frame, and forms only go to ourselves.
 */
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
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

/**
 * Safety rules sent with every page:
 *  - the content rules above,
 *  - no other site can show the app inside a frame (stops "click-jacking" tricks),
 *  - a window another site opened (or one we open) can't reach back into this one,
 *  - the browser never guesses a file's type, and other sites only learn our address, not the full link
 *    (invite, reset and share links stay private),
 *  - the browser doesn't look up the addresses behind links before they are clicked,
 *  - camera, microphone, location and the other device features are switched off, and the browser always uses https.
 */
const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CSP },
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
  // Don't tell visitors which framework the app runs on.
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
  // Lets several copies of the dev server run side by side (each with its own NEXT_DIST_DIR).
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // PGlite (the local database used when DATABASE_URL is not set) ships a WASM
  // file and must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite"],
  // The database upgrade files are read from disk when the app starts, so they must
  // travel with the deployed app.
  outputFileTracingIncludes: { "/**": ["./drizzle/**/*"] },
  // "Track an email" is now a pop-up form, so its old address goes to the results page.
  redirects: async () => [{ source: "/new", destination: "/", permanent: false }],
};

export default nextConfig;
