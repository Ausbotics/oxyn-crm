// Temporary: looks at the pages before recording. Deleted when done.
import { chromium } from "playwright";
const BASE = "http://localhost:3131";
const OUT = process.argv[2];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 1, colorScheme: "light", timezoneId: "Asia/Kolkata", locale: "en-GB" });
const r = await ctx.request.post(BASE + "/api/auth/sign-in/email", { headers: { origin: BASE }, data: { email: "maya@northwind.example", password: "northwind-demo-2026" } });
console.log("sign-in", r.status());
const p = await ctx.newPage();
p.on("console", (m) => { if (m.type() === "error") console.log("console error:", m.text().slice(0, 200)); });
for (const [name, u] of [["home", "/"], ["leads", "/leads"], ["leaderboard", "/leaderboard"]]) {
  await p.goto(BASE + u, { waitUntil: "networkidle" });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: `${OUT}/${name}-first.png` });
  const overlays = await p.evaluate(() => ({
    tour: !!document.querySelector(".driver-popover"),
    dialogs: [...document.querySelectorAll("[role=dialog],dialog[open]")].map((d) => (d.textContent || "").slice(0, 120)),
    h: document.documentElement.scrollHeight,
    scroller: [...document.querySelectorAll("*")].filter((e) => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY)).map((e) => e.tagName + "." + e.className + " " + e.scrollHeight),
  }));
  console.log(name, JSON.stringify(overlays));
  await p.keyboard.press("Escape");
  await p.waitForTimeout(600);
  await p.screenshot({ path: `${OUT}/${name}-full.png`, fullPage: true });
  const text = await p.evaluate(() => document.body.innerText);
  const hits = text.split("\n").filter((l) => /\bopen(ed|s|ing)?\b|open rate/i.test(l));
  console.log(name, "open-words:", JSON.stringify(hits));
}
console.log("localStorage", await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage)))));
await browser.close();
