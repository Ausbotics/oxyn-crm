import { sql } from "drizzle-orm";
import { db } from "./connect";
import type { Db } from "./connect";

export { db } from "./connect";
export type { Db } from "./connect";

export function getDb(): Promise<Db> {
  return Promise.resolve(db);
}

export const at = (d: Date) => sql`${d.toISOString()}::timestamptz`;
