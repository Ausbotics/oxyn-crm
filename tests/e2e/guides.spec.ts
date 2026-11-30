import { test, expect, type Page } from "@playwright/test";
import { newOwner, openAs, sql } from "./helpers";

/** Press Next until the button says Done, then press Done. Returns how many steps there were. */
async function walkToDone(page: Page): Promise<number> {
  const popover = page.locator(".driver-popover");
  await popover.first().waitFor({ state: "visible" });
  let steps = 0;
  for (let i = 0; i < 30; i++) {
    steps++;
    const next = page.locator(".driver-popover-next-btn");
    await expect(next).toBeVisible();
    await page.waitForTimeout(400); // let the step finish moving
    const label = (await next.innerText()).trim();
    await next.click();
    if (label === "Done") break;
  }
  await expect(popover).toHaveCount(0);
  return steps;
}

test.describe("page guides", () => {
  test("a new person's home overview starts once and not again after a reload; a task guide runs to Done", async ({ browser }) => {
    const owner = await newOwner("guideuser", { keepGuides: true });
    expect((await sql<{ n: number }>("select cardinality(seen_guides) as n from users where id = $1", [owner.id]))[0].n).toBe(0);
    const { ctx, page } = await openAs(browser, owner);

    await page.goto("/");
    await expect(page.locator(".driver-popover")).toBeVisible({ timeout: 15_000 });
    const steps = await walkToDone(page);
    expect(steps).toBeGreaterThan(2);
    await expect.poll(async () => (await sql<{ s: string[] }>("select seen_guides as s from users where id = $1", [owner.id]))[0].s).toContain("home");

    await page.reload();
    await page.waitForTimeout(3000);
    await expect(page.locator(".driver-popover")).toHaveCount(0);

    // A task guide from the Guide menu.
    await page.getByRole("button", { name: "Guide" }).first().click();
    await page.getByRole("menuitem", { name: "Log your first email" }).click();
    expect(await walkToDone(page)).toBeGreaterThan(1);
    await ctx.close();
  });
});
