import "server-only";
import { cache } from "react";
import type { Repositories } from "./types";

export type * from "./contracts/core";
export type { Repositories } from "./types";

/**
 * Storage drivers. Each one builds every repository in `Repositories` for one kind of storage.
 * To move to another database or ORM: add src/server/repositories/<driver>/build.ts that implements the
 * same contracts, register it here, and set REPOSITORY_DRIVER. Nothing else in the app changes.
 * Drivers load lazily, so an unused one is never imported.
 */
const DRIVERS: Record<string, () => Promise<Repositories>> = {
  drizzle: async () => (await import("./drizzle/build")).buildDrizzleRepositories(),
};

async function build(): Promise<Repositories> {
  const driver = process.env.REPOSITORY_DRIVER?.trim() || "drizzle";
  const make = DRIVERS[driver];
  if (!make) throw new Error(`Unknown REPOSITORY_DRIVER "${driver}". Known: ${Object.keys(DRIVERS).join(", ")}`);
  return make();
}

// One set per server process. In development it is kept per module (not on globalThis), so editing a
// repository file and saving reloads it without restarting the dev server. The database connection
// itself stays shared (src/db/index.ts).
let built: Promise<Repositories> | undefined;

/** The repositories for this server process (made once). */
export const getRepositories = cache((): Promise<Repositories> => {
  if (!built) {
    built = build().catch((err) => {
      built = undefined;
      throw err;
    });
  }
  return built;
});
