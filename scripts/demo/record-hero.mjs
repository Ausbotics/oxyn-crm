// Records the landing page's hero video: a calm walkthrough of the app, signed in as the demo owner.
// Run the seed first (scripts/demo/seed-demo.mjs). Needs the app on BASE (default http://localhost:3118).
// Output: scripts/demo/out/raw.webm and out/timing.json (convert with ffmpeg afterwards).
import { chromium } from "playwright";
import pg from "pg";
import { mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const BASE = process.env.DEMO_BASE || "http://localhost:3118";
const OUT = new URL("./out/", import.meta.url).pathname;
const STATE = join(tmpdir(), "hero-demo-state.json");
const W = 1600, H = 1000;
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const db = new pg.Client({ connectionString: "postgres://ashish@localhost:5432/openrate_dev?sslmode=disable" });
await db.connect();
const star = (await db.query("select e.id from emails e join organizations o on o.id=e.org_id where o.slug='northwind-demo' and e.recipient_name='Elena Hartmann'")).rows[0].id;
await db.end();

const browser = await chromium.launch();
const base = { viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: "light", timezoneId: "Asia/Kolkata", locale: "en-GB" };

// Warm-up (not recorded): sign in, compile every page, dismiss the one-time pop-up, keep the state.
{
  const ctx = await browser.newContext(base);
  const r = await ctx.request.post(BASE + "/api/auth/sign-in/email", { headers: { origin: BASE }, data: { email: "maya@northwind.example", password: "northwind-demo-2026" } });
  if (!r.ok()) throw new Error("sign-in failed " + r.status());
  const p = await ctx.newPage();
  for (const u of ["/", `/emails/${star}`, "/leads", "/leaderboard", "/insights"]) {
    await p.goto(BASE + u, { waitUntil: "networkidle" });
    await p.waitForTimeout(800);
    await p.getByRole("button", { name: /^(Nice|Got it|Continue|Close)$/ }).first().click({ timeout: 800 }).catch(() => {});
  }
  await p.goto(BASE + "/", { waitUntil: "networkidle" });
  await p.locator(".side-track").click();
  await p.waitForTimeout(1500);
  await p.keyboard.press("Escape");
  await ctx.storageState({ path: STATE });
  await ctx.close();
}

const ctx = await browser.newContext({ ...base, storageState: STATE, recordVideo: { dir: OUT, size: { width: W, height: H } } });
await ctx.addInitScript(() => {
  // A Mac-style pointer drawn in SVG: the black arrow, and the white pointing hand over anything clickable.
  // Each image's top-left corner is placed at the mouse, offset so the tip (arrow) or fingertip (hand) is the point.
  const svg = (body, w, h) => `url("data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${body}</svg>`)}")`;
  const ARROW = svg(
    `<path d='M2 1.6 L2 21.2 L6.9 16.6 L10.2 24.2 L13.6 22.7 L10.4 15.3 L17.2 15.3 Z' fill='#111' stroke='#fff' stroke-width='1.5' stroke-linejoin='round'/>`,
    20, 27,
  );
  const HAND = svg(
    `<path d='M8.6 1.6c-1.1 0-2 .9-2 2v9.6l-1.5-1.6c-.8-.8-2.1-.9-2.9-.1-.7.7-.8 1.9-.1 2.7l5.1 6.4c1.2 1.5 3 2.4 4.9 2.4h3.6c3 0 5.4-2.4 5.4-5.4v-5.4c0-1.1-.9-2-2-2-.5 0-.9.2-1.3.5-.1-1-.9-1.8-2-1.8-.6 0-1.1.3-1.5.7-.3-.8-1-1.3-1.9-1.3-.5 0-.9.2-1.3.4V3.6c0-1.1-.9-2-2-2z' fill='#fff' stroke='#111' stroke-width='1.3' stroke-linejoin='round'/><path d='M10.6 11v4.6M13.9 11.6v4M17 12.4v3.4' stroke='#111' stroke-width='1.1' stroke-linecap='round'/>`,
    24, 26,
  );
  const css = `
    nextjs-portal, [data-nextjs-toast], [data-next-badge-root] { display: none !important; }
    #fake-cursor { position: fixed; left: 0; top: 0; z-index: 2147483647; pointer-events: none; width: 20px; height: 27px;
      margin: -2px 0 0 -2px; background: ${ARROW} no-repeat 0 0 / contain; filter: drop-shadow(0 1px 1.5px rgba(0,0,0,.35));
      transform-origin: 2px 2px; transition: transform .1s ease; }
    #fake-cursor.hand { width: 24px; height: 26px; margin: -2px 0 0 -8.6px; background-image: ${HAND}; transform-origin: 8.6px 2px; }
    #fake-cursor.down { transform: scale(.88); }
    .fake-ripple { position: fixed; z-index: 2147483646; pointer-events: none; width: 14px; height: 14px; margin: -7px 0 0 -7px; border-radius: 50%;
      background: rgba(20,20,20,.16); animation: fake-ripple .5s ease-out forwards; }
    @keyframes fake-ripple { to { transform: scale(3.2); opacity: 0; } }`;
  const clickable = (el) => !!(el && el.closest && el.closest("a, button, [role=button], [role=tab], label, select, summary, input[type=radio], input[type=checkbox]"));
  const start = () => {
    if (document.getElementById("fake-cursor")) return;
    const s = document.createElement("style"); s.textContent = css; document.head.appendChild(s);
    const c = document.createElement("div"); c.id = "fake-cursor";
    let pos = { x: 800, y: 520 };
    try { pos = JSON.parse(sessionStorage.getItem("fake-pos") || "") || pos; } catch {}
    c.style.left = pos.x + "px"; c.style.top = pos.y + "px";
    document.body.appendChild(c);
    addEventListener("mousemove", (e) => {
      c.style.left = e.clientX + "px"; c.style.top = e.clientY + "px";
      c.classList.toggle("hand", clickable(document.elementFromPoint(e.clientX, e.clientY)));
      try { sessionStorage.setItem("fake-pos", JSON.stringify({ x: e.clientX, y: e.clientY })); } catch {}
    }, true);
    addEventListener("mousedown", (e) => {
      c.classList.add("down");
      const r = document.createElement("div"); r.className = "fake-ripple"; r.style.left = e.clientX + "px"; r.style.top = e.clientY + "px";
      document.body.appendChild(r); setTimeout(() => r.remove(), 550);
    }, true);
    addEventListener("mouseup", () => c.classList.remove("down"), true);
  };
  if (document.body) start(); else addEventListener("DOMContentLoaded", start);
});
const page = await ctx.newPage();
const t0 = Date.now();
const K = Number(process.env.PACE || 0.6); // shortens every pause and glide so the clip fits in about 30 seconds

let mx = 800, my = 520;
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
async function glide(x, y, ms = 900) {
  ms *= K;
  const sx = mx, sy = my, start = Date.now();
  for (;;) {
    const t = Math.min(1, (Date.now() - start) / ms);
    const e = ease(t);
    await page.mouse.move(sx + (x - sx) * e, sy + (y - sy) * e);
    if (t >= 1) break;
    await page.waitForTimeout(8);
  }
  mx = x; my = y;
}
async function center(loc) {
  await loc.scrollIntoViewIfNeeded();
  const b = await loc.boundingBox();
  return [b.x + b.width / 2, b.y + b.height / 2];
}
async function moveTo(loc, ms = 900) { const [x, y] = await center(loc); await glide(x, y, ms); }
async function click(loc, ms = 900) {
  await moveTo(loc, ms);
  await page.waitForTimeout(90);
  await page.mouse.down(); await page.waitForTimeout(80); await page.mouse.up();
}
async function scroll(dy, ms = 1100) {
  ms *= K;
  const steps = Math.round(ms / 30);
  for (let i = 0; i < steps; i++) { await page.mouse.wheel(0, dy / steps); await page.waitForTimeout(30); }
}
const pause = (ms) => page.waitForTimeout(ms * K);

// ---- Scene 1: home -------------------------------------------------------
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.waitForSelector(".side-track");
const startAt = (Date.now() - t0) / 1000;
await pause(1300);
await glide(560, 250, 1100);        // the level card
await pause(700);
await glide(520, 500, 900);         // streak
await pause(1000);

// ---- Scene 2: log an email ------------------------------------------------
await click(page.locator(".side-track"), 1000);
await page.waitForSelector("#track-recipient");
await pause(500);
await click(page.locator("#track-recipient"), 700);
await page.keyboard.type("sam.rivera@harborlane.example", { delay: 30 });
await pause(300);
await click(page.locator("textarea[name=notes]"), 600);
await page.keyboard.type("Intro call recap\n\n- Sent the pricing options\n- Follow up Friday if no reply", { delay: 14 });
await pause(1400);
await click(page.getByRole("button", { name: "Cancel" }), 800);
await pause(600);

// ---- Scene 3: an email's detail ------------------------------------------
await scroll(1000, 1200);
await pause(500);
const row = page.locator(`a[href="/emails/${star}"]`).first();
await moveTo(row, 800);
await pause(500);
await page.mouse.down(); await page.waitForTimeout(90); await page.mouse.up();
await page.waitForURL(`**/emails/${star}`);
await pause(1700);
await scroll(520, 1100);
await pause(1700);

// ---- Scene 4: leads -------------------------------------------------------
await click(page.getByRole("link", { name: "Leads", exact: true }).first(), 1000);
await page.waitForURL("**/leads");
await pause(1200);
await scroll(260, 800);
await pause(500);
const held = page.getByText(/has this/).first();
await moveTo(held, 1000);
await pause(1700);

// ---- Scene 5: leaderboard -------------------------------------------------
await click(page.getByRole("link", { name: "Leaderboard", exact: true }).first(), 1100);
await page.waitForURL("**/leaderboard");
await pause(1300);
await glide(540, 395, 900);
await pause(1100);
await glide(1260, 560, 1000);       // the league ladder
await pause(1100);

// ---- Scene 6: insights ----------------------------------------------------
await click(page.getByRole("link", { name: "Insights", exact: true }).first(), 1000);
await page.waitForURL("**/insights");
await pause(1000);
await scroll(700, 1300);
await pause(1700);

// ---- Scene 7: notices, then home ------------------------------------------
await click(page.locator(".nt-bell"), 1100);
await pause(2000);
await page.keyboard.press("Escape");
await pause(300);
await click(page.getByRole("link", { name: "Home", exact: true }).first(), 900);
await page.waitForURL(BASE + "/");
await glide(900, 400, 900);
await pause(1500);

const total = (Date.now() - t0) / 1000;
const video = page.video();
await ctx.close();
const f = readdirSync(OUT).find((n) => n.endsWith(".webm"));
renameSync(join(OUT, f), join(OUT, "raw.webm"));
writeFileSync(join(OUT, "timing.json"), JSON.stringify({ startAt, total }));
console.log({ startAt, total });
await browser.close();
