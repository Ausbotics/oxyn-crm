import { test, expect } from "@playwright/test";
import { addMember, apiSignIn, apiSignUp, emailOf, newOwner, openAs, sql, RUN, type Person } from "./helpers";

const SUPER_EMAIL = process.env.SUPERADMIN_EMAIL;
const SUPER_PASSWORD = process.env.SUPERADMIN_PASSWORD;

test.describe("the platform console", () => {
  test("the super admin pauses an organization, its member sees the paused page, then it is turned back on", async ({ browser }) => {
    expect(SUPER_EMAIL && SUPER_PASSWORD, "Set SUPERADMIN_EMAIL and SUPERADMIN_PASSWORD").toBeTruthy();
    const owner = await newOwner("adminorg");
    const member = await apiSignUp(`Pia Paused ${RUN}`, emailOf("adminmember"));
    await sql("update users set onboarded_at = now(), seen_guides = array['home'] where id = $1", [member.id]);
    await addMember(owner, member, "member");

    const superApi = await apiSignIn(SUPER_EMAIL!, SUPER_PASSWORD!);
    const sup: Person = { name: "Super", email: SUPER_EMAIL!, password: SUPER_PASSWORD!, id: "", api: superApi };
    const s = await openAs(browser, sup);
    await s.page.goto("/admin");
    expect(new URL(s.page.url()).pathname).toBe("/admin");
    await s.page.goto(`/admin/organizations?q=${encodeURIComponent(owner.orgName!)}`);
    const row = s.page.locator("tr", { hasText: owner.orgName! });
    await expect(row).toHaveCount(1);
    await row.getByRole("button", { name: "Pause" }).click();
    await expect(s.page.locator("tr", { hasText: owner.orgName! }).locator(".pill-paused")).toBeVisible();

    const m = await openAs(browser, member);
    await m.page.goto("/");
    await expect(m.page.getByText("This organization is paused")).toBeVisible();

    await s.page.locator("tr", { hasText: owner.orgName! }).getByRole("button", { name: "Turn on" }).click();
    await expect(s.page.locator("tr", { hasText: owner.orgName! }).getByRole("button", { name: "Pause" })).toBeVisible();
    await m.page.goto("/");
    await expect(m.page.getByText("This organization is paused")).toHaveCount(0);
    await expect(m.page.locator(".org-switch").first()).toBeVisible();
    await s.ctx.close();
    await m.ctx.close();
  });

  test("a normal owner is sent away from /admin", async ({ browser }) => {
    const owner = await newOwner("notsuper");
    const { ctx, page } = await openAs(browser, owner);
    await page.goto("/admin");
    await page.waitForLoadState("networkidle");
    expect(new URL(page.url()).pathname.startsWith("/admin")).toBe(false);
    await ctx.close();
  });

  test("the raw organization delete call is refused and the organization stays", async () => {
    const owner = await newOwner("nodelete");
    const res = await owner.api.post("/api/auth/organization/delete", { data: { organizationId: owner.orgId } });
    expect(res.ok()).toBe(false);
    const rows = await sql("select 1 from organizations where id = $1", [owner.orgId]);
    expect(rows.length).toBe(1);
  });
});
