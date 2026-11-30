import type { NextConfig } from "next";

/**
 * Safety rules sent with every page:
 *  - no other site can show the app inside a frame (stops "click-jacking" tricks),
 *  - the browser never guesses a file's type, and other sites only learn our address, not the full link
 *    (invite, reset and share links stay private),
 *  - camera, microphone and location are switched off, and the browser always uses https.
 */
const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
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
