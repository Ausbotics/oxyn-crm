import { test, expect } from "@playwright/test";
import { addMember, apiSignUp, emailOf, newOwner, openAs, sql, logEmail, closeCelebration, RUN, BASE } from "./helpers";

test.describe("sharing", () => {
  test("a public link opens signed out without private notes, and Stop sharing makes it a 404", async ({ browser, request }) => {
    const owner = await newOwner("shareowner");
    const { ctx, page } = await openAs(browser, owner);
    const secret = `private-note-${RUN}`;
    const emailPath = await logEmail(page, emailOf("share-to"), `# Offer for Ben\n${secret} do not show`);
    await page.getByRole("button", { name: "I've sent it" }).click();
    await expect(page.getByRole("button", { name: /Mark as not sent/ })).toBeVisible();
    await closeCelebration(page);

    await page.getByRole("button", { name: "Share…" }).click();
    const panel = page.getByRole("dialog", { name: /Share these results/ });
    await panel.getByRole("button", { name: "Copy public link" }).click();
    const field = panel.getByLabel("Public link");
    await expect(field).toBeVisible();
    const url = await field.inputValue();
    const path = new URL(url).pathname;
    expect(path).toMatch(/^\/share\//);

    const open = await request.get(path);
    expect(open.status()).toBe(200);
    expect(await open.text()).not.toContain(secret);

    await panel.getByRole("button", { name: "Stop sharing" }).click();
    await expect(panel.getByText(/The link is off/)).toBeVisible();
    const gone = await request.get(path);
    expect(gone.status()).toBe(404);
    await ctx.close();
    void emailPath;
  });

  test("sharing a lead with a teammate shows it under Shared with me and sends a notice", async ({ browser }) => {
    const owner = await newOwner("sharelead");
    const mate = await apiSignUp(`Tess Teammate ${RUN}`, emailOf("sharemate"));
    await sql("update users set onboarded_at = now(), seen_guides = array['home','leads','shares','notifications'] where id = $1", [mate.id]);
    await addMember(owner, mate, "member");
    const leadEmail = emailOf("shared-lead");
    await sql("insert into leads (id, email, name, org_id, added_by) values ($1, $2, $3, $4, $5)", [`e2e-${RUN}-share`, leadEmail, "Shared Lead Person", owner.orgId, owner.id]);

    const o = await openAs(browser, owner);
    await o.page.goto("/leads");
    await o.page.getByRole("button", { name: "Share", exact: true }).first().click();
    const panel = o.page.getByRole("dialog", { name: /Share this lead/ });
    await panel.getByLabel("Teammate").selectOption({ label: mate.name });
    await panel.getByLabel("Message").fill("Please take this one");
    await panel.getByRole("button", { name: "Send to teammate" }).click();
    await expect(panel.getByText(/Sent\./)).toBeVisible();
    await o.ctx.close();

    const m = await openAs(browser, mate);
    await m.page.goto("/shares?tab=with");
    await expect(m.page.getByText("Shared lead", { exact: false }).first()).toBeVisible();
    await expect(m.page.getByText("Please take this one")).toBeVisible();
    await m.page.goto("/");
    await m.page.getByRole("button", { name: /^Notifications/ }).locator("visible=true").first().click();
    await expect(m.page.getByRole("dialog", { name: "Notifications" }).getByText(/shared/i).first()).toBeVisible();
    await m.ctx.close();
    void BASE;
  });
});
