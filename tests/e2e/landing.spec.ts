import { test, expect } from "@playwright/test";

for (const width of [1440, 375]) {
  test(`the landing page at ${width}px has no sideways scroll and no console errors`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 812 } });
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(`page error: ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });
    await page.goto("/welcome", { waitUntil: "networkidle" });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test("the hero video is there and the buttons go to sign up and sign in", async ({ page }) => {
  await page.goto("/welcome");
  await expect(page.locator("video").first()).toBeAttached();
  await expect(page.getByRole("link", { name: "Start your organization" }).first()).toHaveAttribute("href", /\/signup/);
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toHaveAttribute("href", /\/login/);
});

test("a FAQ question opens with the keyboard", async ({ page }) => {
  await page.goto("/welcome");
  // Pin one specific question (the second; the first starts open). A ":not([open])" locator would
  // move on to the next closed question as soon as this one opens.
  const item = page.locator("#faq details").nth(1);
  await expect(item).not.toHaveAttribute("open", "");
  const summary = item.locator("summary");
  await summary.scrollIntoViewIfNeeded();
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(item).toHaveAttribute("open", "");
});

test("the landing page says nothing about tracking or clicks", async ({ page }) => {
  await page.goto("/welcome");
  const text = await page.locator("body").innerText();
  expect(text).not.toMatch(/\b(track|tracked|tracking|tracker|click|clicks|clicked|scanner)\b/i);
  await expect(page.getByRole("heading", { name: /Leads\. Follow-ups\./ })).toBeVisible();
});
