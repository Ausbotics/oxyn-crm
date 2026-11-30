import { expect, request as pwRequest, type APIRequestContext, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { Pool } from "pg";

export const BASE = process.env.E2E_BASE_URL || "http://localhost:3128";
export const PASSWORD = "testpass123";
export const GUIDE_KEYS = ["home", "email-detail", "leads", "insights", "leaderboard", "profile", "team", "shares", "notifications", "settings", "admin"];

/** One short random tag per test run, so names and emails never clash with earlier runs. */
export const RUN = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
let counter = 0;
/** A unique tag for one thing inside the run, e.g. uniq("owner") -> "owner-k3j2ab-4". */
export const uniq = (what: string) => `${what}-${RUN}-${++counter}`;
export const emailOf = (what: string) => `${uniq(what)}@e2e.test`;

// ---------- Database (local test databases only) ----------
let pool: Pool | null = null;
function db(): Pool {
  const url = process.env.DATABASE_URL ?? "";
  if (!/openrate_dev|openrate_test/.test(url)) {
    throw new Error("Refusing to touch the database: DATABASE_URL must contain openrate_dev or openrate_test.");
  }
  return (pool ??= new Pool({ connectionString: url, max: 2 }));
}
/** Run one SQL statement on the local test database and return the rows. */
export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await db().query(text, params)).rows as T[];
}
export async function closeDb() {
  await pool?.end();
  pool = null;
}

// ---------- People and organizations through the sign-in API ----------
export type Person = {
  name: string;
  email: string;
  password: string;
  id: string;
  orgId?: string;
  orgName?: string;
  api: APIRequestContext;
};

async function apiContext(): Promise<APIRequestContext> {
  return pwRequest.newContext({ baseURL: BASE, extraHTTPHeaders: { origin: BASE, "content-type": "application/json" } });
}

/** Sign up through /api/auth/sign-up/email. Returns a signed-in API context. */
export async function apiSignUp(name: string, email: string, password = PASSWORD): Promise<Person> {
  const api = await apiContext();
  const res = await api.post("/api/auth/sign-up/email", { data: { name, email, password } });
  expect(res.ok(), `sign-up failed: ${await res.text()}`).toBeTruthy();
  const id = (await res.json()).user.id as string;
  return { name, email, password, id, api };
}

/** Sign in through /api/auth/sign-in/email. */
export async function apiSignIn(email: string, password: string): Promise<APIRequestContext> {
  const api = await apiContext();
  const res = await api.post("/api/auth/sign-in/email", { data: { email, password } });
  expect(res.ok(), `sign-in failed: ${await res.text()}`).toBeTruthy();
  return api;
}

/** Everything a person needs to skip the first-visit tours. */
export async function dismissGuides(userId: string) {
  await sql("update users set seen_guides = $2::text[] where id = $1", [userId, GUIDE_KEYS]);
}
export async function finishOnboarding(userId: string) {
  await sql("update users set onboarded_at = now() where id = $1 and onboarded_at is null", [userId]);
}

/** A new person who owns a new organization, onboarded and with the tours switched off (unless keepGuides). */
export async function newOwner(tag = "owner", opts: { keepGuides?: boolean } = {}): Promise<Person> {
  const name = `${tag[0].toUpperCase()}${tag.slice(1)} Tester ${RUN}`;
  const p = await apiSignUp(name, emailOf(tag));
  const orgName = `${tag} Co ${uniq("org")}`;
  const slug = uniq("org").toLowerCase();
  const res = await p.api.post("/api/auth/organization/create", { data: { name: orgName, slug } });
  expect(res.ok(), `organization create failed: ${await res.text()}`).toBeTruthy();
  p.orgId = (await res.json()).id as string;
  p.orgName = orgName;
  await finishOnboarding(p.id);
  if (!opts.keepGuides) await dismissGuides(p.id);
  return p;
}

/** Add an existing person to an organization straight in the database (when the test is not about inviting). */
export async function addMember(org: Person, person: Person, role: "member" | "admin" = "member") {
  await sql("insert into members (id, organization_id, user_id, role) values ($1, $2, $3, $4)", [uniq("mem"), org.orgId, person.id, role]);
}

// ---------- Browser helpers ----------
/** A browser window that is already signed in as this person. */
export async function openAs(browser: Browser, person: Person, viewport = { width: 1280, height: 860 }): Promise<{ ctx: BrowserContext; page: Page }> {
  const state = await person.api.storageState();
  const ctx = await browser.newContext({ baseURL: BASE, storageState: state, viewport });
  return { ctx, page: await ctx.newPage() };
}

/** Sign in through the real login page. */
export async function signInPage(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

/** Click through the onboarding steps to the end. */
export async function finishOnboardingInBrowser(page: Page) {
  await page.waitForURL(/\/onboarding/);
  const go = page.locator(".ob-go");
  const press = async () => {
    await go.click();
    await page.waitForTimeout(260);
  };
  await press();
  await press();
  await page.locator('input[name="remind"][value="yes"]').check({ force: true });
  await press();
  await press();
  await page.locator('input[name="goal"][value="3"]').check({ force: true });
  await press();
  await press();
  await go.click();
  await page.waitForURL((u) => !u.pathname.startsWith("/onboarding"));
}

/** Text of the whole page body (for "does this name appear anywhere" checks). */
export const bodyText = (page: Page) => page.locator("body").innerText();

/** Log an email to an address through the pop-up and return the new email page's path. */
export async function logEmail(page: Page, to: string, notes = "Hello there"): Promise<string> {
  await page.goto("/");
  await page.getByRole("button", { name: "Log an email" }).first().click();
  await page.locator('input[name="recipient"]').fill(to);
  await page.locator('textarea[name="notes"]').fill(notes);
  await page.locator("dialog[open] form button[type=submit], form button[type=submit]").last().click();
  await page.waitForURL(/\/emails\/[^/?]+/);
  return new URL(page.url()).pathname;
}

/** Open the user menu in the side bar and press Sign out. */
export async function signOut(page: Page) {
  await page.locator('summary[aria-label*="sign out"]:visible').first().click();
  await page.getByRole("button", { name: "Sign out" }).locator("visible=true").first().click();
  await page.waitForURL(/\/login/);
}

/** Close a celebration card ("You won First email") if one is covering the page. It is a reward, not an error. */
export async function closeCelebration(page: Page) {
  const scrim = page.locator(".live-scrim");
  try {
    await scrim.first().waitFor({ state: "visible", timeout: 2500 });
  } catch {
    return;
  }
  await page.keyboard.press("Escape");
  await scrim.first().waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
}
