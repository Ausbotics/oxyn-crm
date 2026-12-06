import { sql } from "drizzle-orm";
import { connect, type Db } from "./connect";
import { ensureSchema } from "./ensure-schema";

export type { Db } from "./connect";

async function init(): Promise<Db> {
  const { db, migrate } = await connect();
  await ensureSchema(db, migrate);
  return db;
}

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

export const at = (d: Date) => sql`${d.toISOString()}::timestamptz`;
