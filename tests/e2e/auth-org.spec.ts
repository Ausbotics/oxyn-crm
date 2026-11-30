import { test, expect } from "@playwright/test";
import { PASSWORD, RUN, emailOf, uniq, finishOnboardingInBrowser, dismissGuides, sql, signOut, signInPage } from "./helpers";

test.describe("sign up, sign in and the landing page", () => {
  test("a new person signs up, makes an organization, finishes onboarding and reaches the app", async ({ page }) => {
    const email = emailOf("signup");
    const orgName = `Signup Co ${uniq("o")}`;
    await page.goto("/signup");
    await page.getByLabel("Your name").fill(`Sam Signup ${RUN}`);
    await page.getByLabel("Work email").fill(email);
    await page.getByLabel("Choose a password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Organization name").fill(orgName);
    await page.getByRole("button", { name: "Create my organization" }).click();
    await page.waitForURL(/\/onboarding/);
    await expect(page.getByText(orgName).first()).toBeVisible();
    await finishOnboardingInBrowser(page);
    await expect(page).toHaveURL(/\/($|\?)/);
    await expect(page.locator(".org-switch .org-name").first()).toContainText(orgName);
    const [u] = await sql<{ id: string }>("select id from users where email = $1", [email]);
    await dismissGuides(u.id);
  });

  test("sign out, then sign in again", async ({ page }) => {
    const email = emailOf("again");
    await page.goto("/signup");
    await page.getByLabel("Your name").fill(`Ada Again ${RUN}`);
    await page.getByLabel("Work email").fill(email);
    await page.getByLabel("Choose a password", { exact: true }).fill(PASSWORD);
    await page.getByLabel("Organization name").fill(`Again Co ${uniq("o")}`);
    await page.getByRole("button", { name: "Create my organization" }).click();
    await finishOnboardingInBrowser(page);
    const [u] = await sql<{ id: string }>("select id from users where email = $1", [email]);
    await dismissGuides(u.id);
    await page.goto("/");
    await signOut(page);
    await signInPage(page, email, PASSWORD);
    await page.waitForURL((u2) => !u2.pathname.startsWith("/login"));
    await expect(page.locator(".org-switch").first()).toBeVisible();
  });

  test("a wrong password shows a friendly error", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill(emailOf("nobody"));
    await page.getByLabel("Password", { exact: true }).fill("not-the-password");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: /match/ })).toContainText(/don't match/i);
    await expect(page).toHaveURL(/\/login/);
  });

  test("signed-out home page is the landing page, and /welcome loads with a heading", async ({ page, request }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Start your organization" }).first()).toBeVisible();
    const res = await request.get("/welcome");
    expect(res.status()).toBe(200);
    await page.goto("/welcome");
    await expect(page.locator("h1").first()).toBeVisible();
  });
});
