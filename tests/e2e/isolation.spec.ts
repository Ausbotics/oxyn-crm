import { test, expect } from "@playwright/test";
import { bodyText, closeCelebration, emailOf, newOwner, openAs, sql, logEmail, uniq } from "./helpers";

test.describe("one organization never sees another's data", () => {
  test("org A's pages never contain org B's names or addresses", async ({ browser }) => {
    const a = await newOwner("isoa");
    const b = await newOwner("isob");
    const aLead = emailOf("iso-a-lead");
    const bLead = emailOf("iso-b-lead");
    const bRecipient = emailOf("iso-b-recipient");
    const bNotice = `Secret notice ${uniq("bn")}`;
    await sql("insert into leads (id, email, name, org_id, added_by) values ($1,$2,'A Lead Person',$3,$4)", [uniq("l"), aLead, a.orgId, a.id]);
    await sql("insert into leads (id, email, name, org_id, added_by) values ($1,$2,'B Lead Person',$3,$4)", [uniq("l"), bLead, b.orgId, b.id]);
    await sql("insert into notifications (id, org_id, user_id, kind, title) values ($1,$2,$3,'system',$4)", [uniq("n"), b.orgId, b.id, bNotice]);

    // Org B logs an email, marks it sent and makes a public link.
    const bs = await openAs(browser, b);
    await logEmail(bs.page, bRecipient, "# B private subject\nB body");
    await bs.page.getByRole("button", { name: "I've sent it" }).click();
    await expect(bs.page.getByRole("button", { name: /Mark as not sent/ })).toBeVisible();
    await closeCelebration(bs.page);
    await bs.page.getByRole("button", { name: "Share…" }).click();
    await bs.page.getByRole("dialog", { name: /Share these results/ }).getByRole("button", { name: "Copy public link" }).click();
    await expect(bs.page.getByLabel("Public link")).toBeVisible();
    await bs.ctx.close();

    const secrets = [b.name, b.email, b.orgName!, bLead, "B Lead Person", bRecipient, "B private subject", bNotice];
    const as = await openAs(browser, a);
    for (const path of ["/", "/leaderboard", "/insights", "/leads", "/shares", "/shares?tab=with", "/notifications", "/team"]) {
      await as.page.goto(path);
      await as.page.waitForLoadState("networkidle");
      await closeCelebration(as.page);
      const text = await bodyText(as.page);
      for (const s of secrets) expect(text, `${path} shows "${s}"`).not.toContain(s);
    }
    // The bell's own list too.
    await as.page.goto("/");
    await as.page.getByRole("button", { name: /^Notifications/ }).locator("visible=true").first().click();
    await expect(as.page.getByRole("dialog", { name: "Notifications" })).not.toContainText(bNotice);
    await as.ctx.close();
  });
});
