import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
export type Migrate = (db: never, config: { migrationsFolder: string }) => Promise<void>;

export async function connect(): Promise<{ db: Db; migrate: Migrate }> {
  const url = process.env.DATABASE_URL?.trim();

  if (url && !/\.neon\.tech/.test(url)) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const clean = new URL(url);
    const wantsSsl = clean.searchParams.get("sslmode") !== "disable";
    clean.searchParams.delete("sslmode");
    const ca = process.env.DATABASE_CA?.trim().replace(/\\n/g, "\n");
    const base = { connectionString: clean.toString(), ssl: wantsSsl ? (ca ? { ca } : true) : false };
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
    pool.on("error", (err) => console.error("[tracker] database connection dropped", err.message));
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
    const { Pool, neonConfig } = await import("@neondatabase/serverless");
    if (typeof globalThis.WebSocket !== "function") {
      throw new Error("Neon needs WebSocket support: run on Node 22 or newer.");
    }
    neonConfig.webSocketConstructor = globalThis.WebSocket;
    await lookUpNeonPublicly();
    const { drizzle } = await import("drizzle-orm/neon-serverless");
    const { migrate } = await import("drizzle-orm/neon-serverless/migrator");
    // A page fires many queries at once, so a small pool makes them queue. Warm connections
    // are kept for a minute so the next request skips the WebSocket handshake, and a query
    // that stalls fails after 10s instead of hanging the page until the function is killed.
    const pool = new Pool({
      connectionString: url,
      max: 12,
      idleTimeoutMillis: 60_000,
      connectionTimeoutMillis: 8_000,
      query_timeout: 10_000,
    });
    pool.on("error", (err: Error) => console.error("[tracker] database connection dropped", err.message));
    const migrateOwn: Migrate = async (_db, config) => {
      const own = new Pool({ connectionString: url, max: 1, connectionTimeoutMillis: 15_000 });
      own.on("error", (err: Error) => console.error("[tracker] database connection dropped", err.message));
      try {
        await (migrate as unknown as Migrate)(drizzle(own, { schema }) as never, config);
      } finally {
        await own.end();
      }
    };
    return { db: drizzle(pool, { schema }) as unknown as Db, migrate: migrateOwn };
  }

  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const { mkdirSync } = await import("node:fs");
  const dir = process.env.PGLITE_DIR || "./.data/pglite";
  mkdirSync(dir, { recursive: true });
  return { db: drizzle(new PGlite(dir), { schema }), migrate: migrate as unknown as Migrate };
}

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
