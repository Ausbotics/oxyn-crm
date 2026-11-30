import { test, expect } from "@playwright/test";
import { closeCelebration, emailOf, logEmail, newOwner, openAs, sql } from "./helpers";

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

test.describe.serial("logged emails: sent, old links, follow-ups", () => {
  let owner: Awaited<ReturnType<typeof newOwner>>;
  let page: import("@playwright/test").Page;
  let emailPath = "";
  let token = "";
  const recipient = emailOf("recipient");

  test.beforeAll(async ({ browser }) => {
    owner = await newOwner("emailowner");
    ({ page } = await openAs(browser, owner));
  });

  test("log an email to a new address through the pop-up and mark it sent", async () => {
    emailPath = await logEmail(page, recipient, "# Offer\nSee https://example.com/pricing for details");
    await page.getByRole("button", { name: "I've sent it" }).click();
    await expect(page.getByRole("button", { name: /Mark as not sent/ })).toBeVisible();
    const id = emailPath.split("/").pop()!;
    const [row] = await sql<{ token: string; status: string; org_id: string }>("select token, status, org_id from emails where id = $1", [id]);
    expect(row.status).toBe("sent");
    expect(row.org_id).toBe(owner.orgId);
    token = row.token;
  });

  test("the old tracking picture address no longer exists", async ({ request }) => {
    const res = await request.get(`/o/${token}.gif`, { headers: { "x-forwarded-for": "203.0.113.9", "user-agent": UA, cookie: "" } });
    expect(res.status()).toBe(404);
  });

  test("no links are made from the notes any more", async () => {
    const id = emailPath.split("/").pop()!;
    expect(await sql("select 1 from links where email_id = $1", [id])).toHaveLength(0);
  });

  test("an old link still forwards to its saved address and nothing is counted", async ({ request }) => {
    // Links saved before links stopped being counted still live in the links table. Put one back by hand.
    const id = emailPath.split("/").pop()!;
    await sql("insert into links (email_id, position, url) values ($1, 1, $2)", [id, "https://example.com/pricing"]);
    const res = await request.get(`/c/${token}/1`, { maxRedirects: 0, headers: { "user-agent": UA, "x-forwarded-for": "203.0.113.10", cookie: "" } });
    expect(res.status()).toBe(302);
    expect(res.headers()["location"]).toContain("example.com/pricing");
    // A link that was never saved is a plain 404, so the address can't be used to send people anywhere else.
    const missing = await request.get(`/c/${token}/2`, { maxRedirects: 0, headers: { cookie: "" } });
    expect(missing.status()).toBe(404);
    // Give a slow write the chance to show up, then check that nothing at all was recorded.
    await page.waitForTimeout(1500);
    const [row] = await sql<{ click_count: number }>("select click_count from emails where id = $1", [id]);
    expect(row.click_count).toBe(0);
    expect(await sql("select 1 from click_events where email_id = $1", [id])).toHaveLength(0);
    expect(await sql("select 1 from notifications where user_id = $1 and kind in ('click', 'open')", [owner.id])).toHaveLength(0);
  });

  test("snooze and done on a follow-up", async () => {
    await page.goto(emailPath);
    await closeCelebration(page);
    const before = (await sql<{ follow_up_at: Date }>("select follow_up_at from emails where token = $1", [token]))[0].follow_up_at;
    expect(before).toBeTruthy();
    await page.getByRole("button", { name: /^Snooze/ }).first().click();
    await expect.poll(async () => String((await sql<{ follow_up_at: Date }>("select follow_up_at from emails where token = $1", [token]))[0].follow_up_at)).not.toBe(String(before));
    await page.getByRole("button", { name: "Done", exact: true }).click();
    await expect.poll(async () => (await sql<{ follow_up_done_at: Date | null }>("select follow_up_done_at from emails where token = $1", [token]))[0].follow_up_done_at).not.toBeNull();
    await expect(page.getByText("Done. No follow-up needed.")).toBeVisible();
  });

  test("another organization's owner gets a 404 on that email", async ({ browser }) => {
    const other = await newOwner("emailother");
    const { ctx, page: p } = await openAs(browser, other);
    const res = await p.goto(emailPath);
    expect(res?.status()).toBe(404);
    await ctx.close();
  });
});
