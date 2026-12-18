/** Runs once when a server starts: a misconfigured sign-in stops it here, before it takes any request. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { env } = await import("@/env");
  env.assertAuthConfig();
}
