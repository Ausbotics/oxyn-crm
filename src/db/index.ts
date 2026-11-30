import { sql } from "drizzle-orm";
import { connect, type Db } from "./connect";
import { ensureSchema } from "./ensure-schema";

export type { Db } from "./connect";

async function init(): Promise<Db> {
  const { db, migrate } = await connect();
  // The platform super admin (SUPERADMIN_EMAIL) is made by Better Auth, see src/server/auth/auth.ts.
  await ensureSchema(db, migrate);
  return db;
}

// Reuse one connection per server process (and across hot reloads in dev).
const g = globalThis as unknown as { __trackerDb?: Promise<Db> };

export function getDb(): Promise<Db> {
  if (!g.__trackerDb) {
    g.__trackerDb = init().catch((err) => {
      g.__trackerDb = undefined;
      throw err;
    });
  }
  return g.__trackerDb;
}

/** A moment as text the database reads as a time, the same on every driver. */
export const at = (d: Date) => sql`${d.toISOString()}::timestamptz`;
