import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
export type Migrate = (db: never, config: { migrationsFolder: string }) => Promise<void>;

/**
 * One Drizzle handle over three Postgres drivers:
 *  - Neon (Postgres over HTTP) when DATABASE_URL points at neon.tech, used on Vercel.
 *  - A normal Postgres server (Aiven, Supabase, RDS, ...) for any other DATABASE_URL.
 *  - PGlite (Postgres compiled to WASM, stored in ./.data/pglite) when DATABASE_URL is empty,
 *    so nothing needs installing to try the app.
 * All three are Postgres, so the rest of the app doesn't care which one runs.
 */
export async function connect(): Promise<{ db: Db; migrate: Migrate }> {
  const url = process.env.DATABASE_URL?.trim();

  if (url && !/\.neon\.tech/.test(url)) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const clean = new URL(url);
    const wantsSsl = clean.searchParams.get("sslmode") !== "disable";
    clean.searchParams.delete("sslmode"); // ssl is set explicitly below
    // Some hosts (Aiven) use their own certificate authority: paste its certificate into DATABASE_CA.
    const ca = process.env.DATABASE_CA?.trim().replace(/\\n/g, "\n");
    const base = { connectionString: clean.toString(), ssl: wantsSsl ? (ca ? { ca } : true) : false };
    // Hosts quietly drop connections that sit unused (and a laptop going to sleep does too).
    // A question sent down a dropped connection used to wait forever, so the page never loaded.
    // Now: unused connections are let go after 10s and every connection is replaced after
    // 5 minutes, reaching the database gives up after 10s and any one question after 10s,
    // so the worst case is a short wait and a "try again" message instead of a hang.
    const pool = new Pool({
      ...base,
      max: 8,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000,
      idleTimeoutMillis: 10_000,
      maxLifetimeSeconds: 300,
      connectionTimeoutMillis: 10_000,
      statement_timeout: 8_000,
      query_timeout: 10_000,
    });
    // A connection the host closes while idle must not take the whole app down.
    pool.on("error", (err) => console.error("[tracker] database connection dropped", err.message));
    // Database upgrades can take longer than a normal question, so they get their own
    // single connection without those limits, closed again straight after.
    const migrateOwn: Migrate = async (_db, config) => {
      const own = new Pool({ ...base, max: 1, connectionTimeoutMillis: 15_000 });
      own.on("error", (err) => console.error("[tracker] database connection dropped", err.message));
      try {
        await (migrate as unknown as Migrate)(drizzle(own, { schema }) as never, config);
      } finally {
        await own.end();
      }
    };
    return { db: drizzle(pool, { schema }), migrate: migrateOwn };
  }

  if (url) {
    const { neon, neonConfig } = await import("@neondatabase/serverless");
    // By default the driver asks an "api." copy of the database's address, which some home
    // routers refuse to look up (the page then fails with "fetch failed"). The database's own
    // address answers the same requests, so use that one.
    neonConfig.fetchEndpoint = (host) => `https://${host}/sql`;
    await lookUpNeonPublicly();
    const { drizzle } = await import("drizzle-orm/neon-http");
    const { migrate } = await import("drizzle-orm/neon-http/migrator");
    return { db: drizzle(neon(url), { schema }), migrate: migrate as unknown as Migrate };
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const { mkdirSync } = await import("node:fs");
  const dir = process.env.PGLITE_DIR || "./.data/pglite";
  mkdirSync(dir, { recursive: true });
  return { db: drizzle(new PGlite(dir), { schema }), migrate: migrate as unknown as Migrate };
}

/**
 * Some home and office networks can't look up neon.tech addresses at all ("getaddrinfo ENOTFOUND").
 * When the normal lookup fails for a neon.tech address, ask public lookup servers instead.
 * Everything else, and any network where the normal lookup works (Vercel), is left alone.
 */
let neonLookupPatched = false;
async function lookUpNeonPublicly() {
  if (neonLookupPatched) return;
  neonLookupPatched = true;
  const dns = (await import("node:dns")).default;
  const publicDns = new dns.Resolver({ timeout: 3000, tries: 2 });
  publicDns.setServers(["1.1.1.1", "8.8.8.8"]);
  const normal = dns.lookup;
  type Cb = (err: NodeJS.ErrnoException | null, address?: unknown, family?: number) => void;
  const patched = (host: string, opts: unknown, cb?: Cb) => {
    if (typeof opts === "function") [cb, opts] = [opts as Cb, {}];
    const o = (typeof opts === "number" ? { family: opts } : (opts ?? {})) as { all?: boolean };
    (normal as (...a: unknown[]) => void)(host, opts, (err: NodeJS.ErrnoException | null, ...rest: unknown[]) => {
      if (!err || err.code !== "ENOTFOUND" || !/\.neon\.tech$/i.test(host)) return (cb as (...a: unknown[]) => void)(err, ...rest);
      publicDns.resolve4(host, (err2, addrs) => {
        if (err2 || addrs.length === 0) return cb!(err);
        if (o.all) cb!(null, addrs.map((address) => ({ address, family: 4 })));
        else cb!(null, addrs[0], 4);
      });
    });
  };
  dns.lookup = patched as typeof dns.lookup;
}
