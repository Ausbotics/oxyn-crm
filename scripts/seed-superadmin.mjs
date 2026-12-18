// Create or update the platform super admin from SUPERADMIN_EMAIL / SUPERADMIN_PASSWORD / SUPERADMIN_NAME:
//   npm run db:seed-admin
// Does what the app does on start (src/server/auth/super-admin.ts), without starting the app. Safe to run again:
// an existing account keeps its id and gets the current password, and its sessions are signed out if that changed.
import nextEnv from "@next/env";
import pg from "pg";
import bcrypt from "bcryptjs";
import { randomBytes, randomUUID } from "node:crypto";

nextEnv.loadEnvConfig(process.cwd());
const read = (n) => process.env[n]?.trim() || undefined;

const url = read("DATABASE_URL");
const email = read("SUPERADMIN_EMAIL")?.toLowerCase();
const password = process.env.SUPERADMIN_PASSWORD;
const name = read("SUPERADMIN_NAME") || "Super Admin";

if (!url) fail("DATABASE_URL is not set.");
if (!email || !password) fail("Set SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD in .env first.");
if (password.length < 8) fail("SUPERADMIN_PASSWORD must be at least 8 characters.");

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

// Same shape as better-auth's own ids: 32 letters and digits.
const ALPHABET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
const newId = () => [...randomBytes(32)].map((b) => ALPHABET[b % ALPHABET.length]).join("");

const client = new pg.Client({ connectionString: url });
await client.connect();
const q = (s, p) => client.query(s, p);
console.log(`Seeding super admin ${email} into ${new URL(url).hostname}`);

try {
  await q("begin");
  let id = (await q("select id from users where lower(email) = $1", [email])).rows[0]?.id;
  let changed = false;

  if (!id) {
    id = newId();
    await q(
      `insert into users (id, email, name, email_verified, role, active, banned, onboarded_at)
       values ($1, $2, $3, true, 'superadmin', true, false, now())`,
      [id, email, name],
    );
    console.log("Created the account.");
  }

  const account = (
    await q("select id, password from auth_accounts where user_id = $1 and provider_id = 'credential' limit 1", [id])
  ).rows[0];
  if (!account) {
    await q(
      "insert into auth_accounts (id, account_id, provider_id, user_id, password) values ($1, $2, 'credential', $2, $3)",
      [randomUUID(), id, await bcrypt.hash(password, 10)],
    );
    changed = true;
  } else if (!account.password || !(await bcrypt.compare(password, account.password))) {
    await q("update auth_accounts set password = $1, updated_at = now() where id = $2", [
      await bcrypt.hash(password, 10),
      account.id,
    ]);
    changed = true;
    console.log("Set the password.");
  }

  const before = (await q("select role from users where id = $1", [id])).rows[0].role;
  await q(
    `update users set role = 'superadmin', active = true, banned = false, email_verified = true,
       onboarded_at = coalesce(onboarded_at, now()), updated_at = now() where id = $1`,
    [id],
  );
  if (changed || before !== "superadmin") await q("delete from auth_sessions where user_id = $1", [id]);
  await q("commit");
  console.log(`Done. ${email} is the platform super admin (user id ${id}).`);
} catch (err) {
  await q("rollback").catch(() => {});
  throw err;
} finally {
  await client.end();
}
