import "server-only";
import { cache } from "react";
import type { Repositories } from "./types";

import { env } from "@/env";
export type * from "./contracts/core";
export type { Repositories } from "./types";

const DRIVERS: Record<string, () => Promise<Repositories>> = {
  drizzle: async () =>
    (await import("./drizzle/build")).buildDrizzleRepositories(),
};

async function build(): Promise<Repositories> {
  const driver = env.repositoryDriver;
  const make = DRIVERS[driver];
  if (!make)
    throw new Error(
      `Unknown REPOSITORY_DRIVER "${driver}". Known: ${Object.keys(DRIVERS).join(", ")}`,
    );
  return make();
}

let built: Promise<Repositories> | undefined;

export const getRepositories = cache((): Promise<Repositories> => {
  if (!built) {
    built = build().catch((err) => {
      built = undefined;
      throw err;
    });
  }
  return built;
});
