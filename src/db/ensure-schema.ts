import { sql } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import path from "node:path";
import type { Db, Migrate } from "./connect";

function rowsOf<T>(result: unknown): T[] {
  return Array.isArray(result) ? (result as T[]) : ((result as { rows?: T[] }).rows ?? []);
}

export async function ensureSchema(db: Db, migrate: Migrate): Promise<{ hasUsers: boolean }> {
  const migrationsFolder = path.join(process.cwd(), "drizzle");
  const migrations = readMigrationFiles({ migrationsFolder });
  const latest = migrations[migrations.length - 1].folderMillis;

  try {
    const [row] = rowsOf<{ m: string | number | null; has_users: boolean }>(
      await db.execute(
        sql`SELECT (SELECT max(created_at) FROM drizzle.__drizzle_migrations) AS m, EXISTS (SELECT 1 FROM users) AS has_users`,
      ),
    );
    if (Number(row?.m) >= latest) return { hasUsers: Boolean(row?.has_users) };
  } catch {
  }

  const baseline = migrations[0];
  await db.execute(sql`CREATE SCHEMA IF NOT EXISTS drizzle`);
  await db.execute(
    sql`CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint)`,
  );
  await db.execute(sql`
    INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
    SELECT ${baseline.hash}::text, ${baseline.folderMillis}::bigint
     WHERE to_regclass('public.users') IS NOT NULL
       AND to_regclass('public.sessions') IS NOT NULL
       AND to_regclass('public.emails') IS NOT NULL
       AND to_regclass('public.links') IS NOT NULL
       AND to_regclass('public.open_events') IS NOT NULL
       AND to_regclass('public.click_events') IS NOT NULL
       AND to_regclass('public.click_events_email_idx') IS NOT NULL
       AND to_regclass('public.open_events_email_idx') IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations)`);

  await migrate(db as never, { migrationsFolder });
  const [{ has_users }] = rowsOf<{ has_users: boolean }>(await db.execute(sql`SELECT EXISTS (SELECT 1 FROM users) AS has_users`));
  return { hasUsers: Boolean(has_users) };
}
