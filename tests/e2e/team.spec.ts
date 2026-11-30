import { test, expect, type Browser } from "@playwright/test";
import { PASSWORD, RUN, BASE, emailOf, finishOnboardingInBrowser, dismissGuides, newOwner, openAs, sql, apiSignIn, signInPage, type Person } from "./helpers";

// These steps build on each other (invite, join, promote, reset, pause), so they run in order.
test.describe.serial("team: invites, roles, pausing and password reset", () => {
  let owner: Person;
  let ownerPage: import("@playwright/test").Page;
  const mateEmail = emailOf("mate");
  const mateName = `Mike Mate ${RUN}`;
  let matePassword = PASSWORD;
  let mateId = "";
  let inviteLink = "";

  test.beforeAll(async ({ browser }: { browser: Browser }) => {
    owner = await newOwner("teamowner");
    ({ page: ownerPage } = await openAs(browser, owner));
  });

  test("the owner invites a member and copies the link", async () => {
    await ownerPage.goto("/team?tab=invitations");
    await ownerPage.locator("#invite-email").fill(mateEmail);
    await ownerPage.locator("#invite-role").selectOption("member");
    await ownerPage.getByRole("button", { name: "Make invite link" }).click();
    const line = ownerPage.locator(".invite-notice .code-line");
    await expect(line).toBeVisible();
    inviteLink = (await line.innerText()).trim();
    expect(inviteLink).toMatch(/\/invite\/[A-Za-z0-9]{20,}$/);
  });

  test("a fresh browser signs up through the link and lands in the same organization as a member", async ({ browser }) => {
    const ctx = await browser.newContext({ baseURL: BASE });
    const page = await ctx.newPage();
    await page.goto(inviteLink.replace(/^https?:\/\/[^/]+/, ""));
    await expect(page.getByRole("heading", { name: `Join ${owner.orgName}` })).toBeVisible();
    await page.getByLabel("Your name").fill(mateName);
    await page.getByLabel("Choose a password").fill(matePassword);
    await page.getByRole("button", { name: "Create account and join" }).click();
    await finishOnboardingInBrowser(page);
    await expect(page.locator(".org-switch .org-name").first()).toContainText(owner.orgName!);
    await expect(page.locator(".org-switch .org-role").first()).toHaveText("Member");
    [{ id: mateId }] = await sql<{ id: string }>("select id from users where email = $1", [mateEmail]);
    await dismissGuides(mateId);

    // A member cannot open the Team page.
    await page.goto("/team");
    await page.waitForLoadState("networkidle");
    expect(new URL(page.url()).pathname).not.toBe("/team");
    await ctx.close();
  });

  test("the owner makes the member an admin", async () => {
    await ownerPage.goto("/team");
    const row = ownerPage.locator(".member", { hasText: mateEmail });
    await row.locator("select.role-select").selectOption("admin");
    await expect.poll(async () => (await sql<{ role: string }>("select role from members where user_id = $1 and organization_id = $2", [mateId, owner.orgId]))[0]?.role).toBe("admin");
    await ownerPage.reload();
    await expect(ownerPage.locator(".member", { hasText: mateEmail }).locator("select.role-select")).toHaveValue("admin");
    // put them back to a plain member for the next steps
    await ownerPage.locator(".member", { hasText: mateEmail }).locator("select.role-select").selectOption("member");
    await expect.poll(async () => (await sql<{ role: string }>("select role from members where user_id = $1 and organization_id = $2", [mateId, owner.orgId]))[0]?.role).toBe("member");
  });

  test("the owner makes a reset link and the member resets the password and signs in", async ({ browser }) => {
    await ownerPage.goto("/team");
    const row = ownerPage.locator(".member", { hasText: mateEmail });
    await row.getByRole("button", { name: "Make a password reset link" }).click();
    const line = row.locator(".reset-link .code-line");
    await expect(line).toBeVisible();
    const resetUrl = (await line.innerText()).trim();
    expect(resetUrl).toMatch(/\/api\/auth\/reset-password\//);

    const ctx = await browser.newContext({ baseURL: BASE });
    const page = await ctx.newPage();
    await page.goto(resetUrl);
    await page.waitForURL(/\/reset-password\?token=/);
    matePassword = "brandnew-pass-1";
    await page.getByLabel("New password").fill(matePassword);
    await page.getByLabel("Type it again").fill(matePassword);
    await page.getByRole("button", { name: "Save new password" }).click();
    await page.waitForURL(/\/login\?reset=1/);
    await expect(page.getByText("Your password is changed")).toBeVisible();
    await signInPage(page, mateEmail, matePassword);
    await page.waitForURL((u) => u.pathname === "/");
    await ctx.close();
  });

  test("the owner pauses the member here: the member sees the paused page, and a second organization still works", async ({ browser }) => {
    await ownerPage.goto("/team");
    const row = ownerPage.locator(".member", { hasText: mateEmail });
    await row.getByRole("button", { name: "Pause", exact: true }).click();
    await row.getByRole("button", { name: "Pause them in this organization?" }).click();
    await expect(row.getByText("Paused in this organization")).toBeVisible();

    const mateApi = await apiSignIn(mateEmail, matePassword);
    const mate: Person = { name: mateName, email: mateEmail, password: matePassword, id: mateId, api: mateApi };
    const { ctx, page } = await openAs(browser, mate);
    await page.goto("/");
    await page.waitForURL(/\/signup\/organization/);
    await expect(page.getByText("You've been paused in")).toBeVisible();

    // The member makes a second organization of their own: that one works as normal.
    const res = await mateApi.post("/api/auth/organization/create", { data: { name: `Mate Co ${RUN}`, slug: `mate-co-${RUN}`.toLowerCase() } });
    expect(res.ok()).toBeTruthy();
    const fresh = await openAs(browser, { ...mate, api: await apiSignIn(mateEmail, matePassword) });
    await fresh.page.goto("/");
    await expect(fresh.page.locator(".org-switch .org-name").first()).toContainText(`Mate Co ${RUN}`);
    await fresh.ctx.close();
    await ctx.close();
  });
});
