import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { env } from "@/env";
import * as schema from "./schema";

const pool = new Pool({
  connectionString: env.databaseUrl,
});

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export const db: Db = drizzle(pool, { schema });
