import { test, expect } from "@playwright/test";

test("the cookie banner shows on a first visit, and 'Only necessary' hides it and remembers the choice", async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto("/welcome");
  const banner = page.locator("[data-consent-banner]");
  await expect(banner).toBeVisible();
  await expect(banner.getByRole("button", { name: "Accept all" })).toBeVisible();
  await expect(banner.getByRole("button", { name: "Choose" })).toBeVisible();
  // It does not block the page: the sign-in link still works.
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();

  await banner.getByRole("button", { name: "Only necessary" }).click();
  await expect(banner).toHaveCount(0);
  const saved = (await ctx.cookies()).find((c) => c.name === "oxyn_consent");
  expect(saved).toBeTruthy();
  expect(JSON.parse(decodeURIComponent(saved!.value))).toMatchObject({ v: 1, p: 0, a: 0 });

  await page.reload();
  await expect(banner).toHaveCount(0);
  await ctx.close();
});

test("'Choose' opens the toggles, and the banner works with the keyboard", async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto("/welcome");
  const banner = page.locator("[data-consent-banner]");
  await banner.getByRole("button", { name: "Choose" }).focus();
  await page.keyboard.press("Enter");
  await expect(banner.getByRole("checkbox", { name: /Needed/ })).toBeDisabled();
  await banner.getByRole("checkbox", { name: /Remembered settings/ }).focus();
  await page.keyboard.press("Space"); // starts on; this turns it off
  await banner.getByRole("button", { name: "Save my choice" }).focus();
  await page.keyboard.press("Enter");
  await expect(banner).toHaveCount(0);
  const saved = (await ctx.cookies()).find((c) => c.name === "oxyn_consent");
  expect(JSON.parse(decodeURIComponent(saved!.value))).toMatchObject({ p: 0, a: 0 });
  await ctx.close();
});

test("the cookies page loads signed out, lists what is stored, and the choice can be changed", async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await page.goto("/cookies");
  await expect(page).toHaveURL(/\/cookies$/);
  await expect(page.getByRole("heading", { name: "Cookies", level: 1 })).toBeVisible();
  for (const name of ["openrate.session_token", "oxyn_consent", "ot_theme", "ot_side"]) {
    await expect(page.locator(".legal-table").getByText(name, { exact: true })).toBeVisible();
  }

  const controls = page.locator("[data-consent-controls]");
  await controls.getByRole("button", { name: "Only necessary" }).click();
  await expect(controls.getByRole("status")).toContainText("Saved");
  let saved = (await ctx.cookies()).find((c) => c.name === "oxyn_consent");
  expect(JSON.parse(decodeURIComponent(saved!.value))).toMatchObject({ p: 0, a: 0 });

  await controls.getByRole("button", { name: "Accept all" }).click();
  saved = (await ctx.cookies()).find((c) => c.name === "oxyn_consent");
  expect(JSON.parse(decodeURIComponent(saved!.value))).toMatchObject({ p: 1, a: 1 });

  // Reloading shows the saved choice in the toggles.
  await page.reload();
  await expect(page.locator("[data-consent-controls]").getByRole("checkbox", { name: /Remembered settings/ })).toBeChecked();
  await expect(page.locator("[data-consent-banner]")).toHaveCount(0);
  await ctx.close();
});

test("declining remembered settings clears the theme cookie and the footer links to /cookies", async ({ browser }) => {
  const ctx = await browser.newContext();
  await ctx.addCookies([{ name: "ot_theme", value: "dark", url: "http://localhost:3128" }]);
  const page = await ctx.newPage();
  await page.goto("/welcome");
  await page.locator("[data-consent-banner]").getByRole("button", { name: "Only necessary" }).click();
  expect((await ctx.cookies()).find((c) => c.name === "ot_theme")).toBeUndefined();
  await expect(page.locator("footer").getByRole("link", { name: "Cookies" })).toHaveAttribute("href", "/cookies");
  await ctx.close();
});
