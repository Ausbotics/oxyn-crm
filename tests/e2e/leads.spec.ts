import { test, expect } from "@playwright/test";
import { addMember, apiSignUp, emailOf, newOwner, openAs, sql, closeCelebration, RUN } from "./helpers";

test.describe("the shared lead list", () => {
  test("add one lead and import a small CSV in the pop-ups; the counts are shown", async ({ browser }) => {
    const owner = await newOwner("leadowner");
    const { ctx, page } = await openAs(browser, owner);
    await page.goto("/leads");

    const single = emailOf("lead-one");
    await page.getByRole("button", { name: /^Add (a )?lead$/ }).first().click();
    const add = page.locator("dialog[open]");
    await add.getByLabel("Email").fill(single);
    await add.getByLabel("Name").fill(`Lena Lead ${RUN}`);
    await add.getByRole("button", { name: "Add lead", exact: true }).click();
    await expect.poll(async () => (await sql("select 1 from leads where email = $1 and org_id = $2", [single, owner.orgId])).length).toBe(1);
    await page.keyboard.press("Escape");

    const a = emailOf("csv-a");
    const b = emailOf("csv-b");
    const csv = `Email,Name,Company\n${a},Ann Csv,Acme\n${b},Bo Csv,Beta\n${single},Dup Person,Acme\nnot-an-email,Bad Row,X\n`;
    await page.goto("/leads");
    await page.getByRole("button", { name: /^Import (a )?CSV$/ }).first().click();
    const imp = page.locator("dialog[open]");
    await imp.getByLabel(/CSV file/).setInputFiles({ name: "leads.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await imp.getByRole("button", { name: "Import", exact: true }).click();
    await expect(page.getByText("Added 2 leads.")).toBeVisible();
    await expect(page.getByText(/1 was already in your list/)).toBeVisible();
    await expect(page.getByText(/1 row skipped/)).toBeVisible();
    await ctx.close();
  });

  test("emailing a lead marks it held", async ({ browser }) => {
    const owner = await newOwner("leadheld");
    const target = emailOf("held-lead");
    await sql("insert into leads (id, email, name, org_id, added_by) values ($1, $2, $3, $4, $5)", [`e2e-${RUN}-held`, target, "Hana Held", owner.orgId, owner.id]);
    const { ctx, page } = await openAs(browser, owner);
    await page.goto("/leads");
    await page.getByRole("button", { name: "Email", exact: true }).first().click();
    const dlg = page.locator("dialog[open]");
    await expect(dlg.locator('input[name="recipient"]')).toHaveValue(target);
    await dlg.locator("form button[type=submit]").last().click();
    await page.waitForURL(/\/emails\//);
    const [lead] = await sql<{ held_by: string | null; email_id: string | null }>("select held_by, email_id from leads where email = $1 and org_id = $2", [target, owner.orgId]);
    expect(lead.held_by).toBe(owner.id);
    expect(lead.email_id).toBeTruthy();
    await page.goto("/leads");
    await closeCelebration(page);
    await expect(page.getByRole("link", { name: "Finish draft" }).first()).toBeVisible();
    await ctx.close();
  });

  test("a plain member cannot export the lead list", async ({ browser }) => {
    const owner = await newOwner("leadexport");
    const member = await apiSignUp(`Mia Member ${RUN}`, emailOf("lead-member"));
    await sql("update users set onboarded_at = now(), seen_guides = array['home','leads'] where id = $1", [member.id]);
    await addMember(owner, member, "member");
    const m = await openAs(browser, member);
    const denied = await m.ctx.request.get("/leads/export");
    expect(denied.status()).toBe(403);
    const o = await openAs(browser, owner);
    const allowed = await o.ctx.request.get("/leads/export");
    expect(allowed.status()).toBe(200);
    await m.ctx.close();
    await o.ctx.close();
  });

  test("the same address can be a lead in two organizations", async ({ browser }) => {
    const a = await newOwner("leadtwoa");
    const b = await newOwner("leadtwob");
    const shared = emailOf("both-orgs");
    for (const o of [a, b]) {
      const { ctx, page } = await openAs(browser, o);
      await page.goto("/leads");
      await page.getByRole("button", { name: /^Add (a )?lead$/ }).first().click();
      const dlg = page.locator("dialog[open]");
      await dlg.getByLabel("Email").fill(shared);
      await dlg.getByRole("button", { name: "Add lead", exact: true }).click();
      await expect.poll(async () => (await sql("select 1 from leads where email = $1 and org_id = $2", [shared, o.orgId])).length).toBe(1);
      await ctx.close();
    }
    const rows = await sql("select 1 from leads where email = $1", [shared]);
    expect(rows.length).toBe(2);
  });
});
