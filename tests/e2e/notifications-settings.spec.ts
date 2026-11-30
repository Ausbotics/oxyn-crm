import { test, expect } from "@playwright/test";
import { RUN, newOwner, openAs, sql, uniq } from "./helpers";

test.describe("notifications and settings", () => {
  test("the bell count goes down on Mark all as read", async ({ browser }) => {
    const owner = await newOwner("bell");
    for (let i = 1; i <= 3; i++) {
      await sql("insert into notifications (id, org_id, user_id, kind, title) values ($1, $2, $3, 'system', $4)", [uniq("n"), owner.orgId, owner.id, `Test notice ${i}`]);
    }
    const { ctx, page } = await openAs(browser, owner);
    await page.goto("/");
    const bell = page.getByRole("button", { name: /^Notifications/ }).locator("visible=true").first();
    await expect(bell).toHaveAccessibleName("Notifications, 3 unread");
    await bell.click();
    await page.getByRole("button", { name: "Mark all as read" }).click();
    await expect(bell).toHaveAccessibleName("Notifications");
    await expect.poll(async () => (await sql("select 1 from notifications where user_id = $1 and read_at is null", [owner.id])).length).toBe(0);
    await ctx.close();
  });

  test("settings: change the name and it stays; turn follow-up reminders off and it saves; there is no clicks switch", async ({ browser }) => {
    const owner = await newOwner("settings");
    const { ctx, page } = await openAs(browser, owner);
    await page.goto("/settings");
    const newName = `Renamed Person ${RUN}`;
    await page.getByLabel("Your name").fill(newName);
    await page.getByRole("button", { name: "Save details" }).click();
    await expect(page.getByText("Saved. Your details are updated.")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Your name")).toHaveValue(newName);

    await page.getByRole("tab", { name: "Notifications" }).click();
    await expect(page.getByRole("switch", { name: /click/i })).toHaveCount(0);
    const sw = page.getByRole("switch", { name: /Follow-up reminders/ });
    await expect(sw).toBeChecked();
    await sw.click();
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    await expect.poll(async () => (await sql<{ p: { followUps?: boolean; clicks?: boolean } }>("select notify_prefs as p from users where id = $1", [owner.id]))[0].p.followUps).toBe(false);
    expect((await sql<{ p: { clicks?: boolean } }>("select notify_prefs as p from users where id = $1", [owner.id]))[0].p.clicks).toBeUndefined();
    await page.reload();
    await page.getByRole("tab", { name: "Notifications" }).click();
    await expect(page.getByRole("switch", { name: /Follow-up reminders/ })).not.toBeChecked();
    await ctx.close();
  });

  test("Show page guides again resets the guides", async ({ browser }) => {
    const owner = await newOwner("guidesreset");
    const before = await sql<{ n: number }>("select cardinality(seen_guides) as n from users where id = $1", [owner.id]);
    expect(before[0].n).toBeGreaterThan(5);
    const { ctx, page } = await openAs(browser, owner);
    await page.goto("/settings");
    await page.getByRole("tab", { name: "Help & guides" }).click();
    await page.getByRole("button", { name: "Show page guides again" }).click();
    await expect(page.getByText("The guides will show again")).toBeVisible();
    await expect.poll(async () => (await sql<{ n: number }>("select cardinality(seen_guides) as n from users where id = $1", [owner.id]))[0].n).toBe(0);
    await ctx.close();
  });
});
