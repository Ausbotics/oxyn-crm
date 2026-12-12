// Apply pending database migrations from ./drizzle. Run before starting a new version of the app:
//   npm run db:migrate
// Reads .env the same way Next.js does (so DATABASE_URL=${DATABASE_URL_LOCAL} expands). Migrations are
// written to be safe to run twice, and the migrator skips ones already applied.
import nextEnv from "@next/env";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";

nextEnv.loadEnvConfig(process.cwd());
const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}
const pool = new pg.Pool({ connectionString: url });
try {
  await migrate(drizzle(pool), { migrationsFolder: "./drizzle" });
  const { rows } = await pool.query("select count(*)::int as n from drizzle.__drizzle_migrations");
  console.log(`Database is up to date (${rows[0].n} migrations applied).`);
} finally {
  await pool.end();
}
