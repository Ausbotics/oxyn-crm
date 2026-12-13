import pg from "pg";
import { randomBytes } from "node:crypto";

const BASE = process.env.DEMO_BASE || process.env.APP_URL || "http://localhost:3000";
const DB = process.env.DATABASE_URL;
if (!DB) throw new Error("DATABASE_URL is not set. Run with: node --env-file=.env scripts/demo/seed-demo.mjs");
const PASSWORD = "northwind-demo-2026";
const SLUG = "northwind-demo";
const TERMS_VERSION = "2026-12-11"; // keep in step with src/lib/legal.ts

const dbHost = new URL(DB).hostname;
if (!["localhost", "127.0.0.1", "::1"].includes(dbHost)) throw new Error("Refusing to run: DATABASE_URL host is " + dbHost + ", not a local database.");
const client = new pg.Client({ connectionString: DB });
await client.connect();
// Demo data only ever goes into a database on this machine.
const host = new URL(DB).hostname;
if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host)) throw new Error("Refusing to run: database host is " + host + ", not localhost");
const who = (await client.query("select current_database() d")).rows[0].d;
console.log("Seeding database", who, "via", BASE);
const q = (s, p) => client.query(s, p);
const id = (n = 10) => randomBytes(n).toString("hex").slice(0, n);

const PEOPLE = [
  { name: "Maya Lindqvist", email: "maya@northwind.example", role: "owner", goal: 4 },
  { name: "Daniel Okafor", email: "daniel@northwind.example", role: "admin", goal: 3 },
  { name: "Priya Raman", email: "priya@northwind.example", role: "member", goal: 3 },
  { name: "Tomas Ferreira", email: "tomas@northwind.example", role: "member", goal: 3 },
];

async function api(path, body, jar) {
  const res = await fetch(BASE + "/api/auth" + path, {
    method: "POST",
    headers: { "content-type": "application/json", origin: BASE, ...(jar.c ? { cookie: jar.c } : {}) },
    body: JSON.stringify(body),
  });
  const set = res.headers.getSetCookie?.() ?? [];
  if (set.length) jar.c = [...new Map([...(jar.c ?? "").split("; ").filter(Boolean).map((x) => [x.split("=")[0], x]), ...set.map((s) => s.split(";")[0]).map((x) => [x.split("=")[0], x])]).values()].join("; ");
  return { ok: res.ok, status: res.status, json: await res.json().catch(() => null) };
}

await q("delete from organizations where slug = $1", [SLUG]);

const jars = {};
for (const p of PEOPLE) {
  jars[p.email] = {};
  const r = await api("/sign-up/email", { email: p.email, password: PASSWORD, name: p.name, termsVersion: TERMS_VERSION }, jars[p.email]);
  const s = await api("/sign-in/email", { email: p.email, password: PASSWORD }, jars[p.email]);
  if (!s.ok) throw new Error("sign-in failed for " + p.email + " " + JSON.stringify(s.json));
  console.log(p.email, "sign-up", r.status, "sign-in", s.status);
}
const uid = {};
for (const p of PEOPLE) uid[p.email] = (await q("select id from users where email=$1", [p.email])).rows[0].id;
await q("delete from notifications where user_id = any($1)", [Object.values(uid)]);

const owner = PEOPLE[0];
const org = await api("/organization/create", { name: "Northwind Studio", slug: SLUG }, jars[owner.email]);
if (!org.ok) throw new Error("org create failed " + JSON.stringify(org.json));
const orgId = org.json.id ?? (await q("select id from organizations where slug=$1", [SLUG])).rows[0].id;
await q("update organizations set timezone='Asia/Kolkata' where id=$1", [orgId]);
for (const p of PEOPLE.slice(1)) {
  await q("insert into members (id, organization_id, user_id, role) values ($1,$2,$3,$4) on conflict do nothing", [id(16), orgId, uid[p.email], p.role]);
}
for (const p of PEOPLE) {
  await q("update users set onboarded_at = now() - interval '25 days', daily_goal=$2, follow_up_auto=true, follow_up_days=3, follow_up_if='always' where email=$1", [p.email, p.goal]);
}
console.log("org", orgId);

const NOW = new Date();
const FIRST = ["Elena", "Marcus", "Sofia", "Jonas", "Amara", "Leo", "Nadia", "Oskar", "Hana", "Ravi", "Clara", "Mateo", "Ines", "Felix", "Yuki", "Bruno", "Alma", "Idris", "Greta", "Kofi", "Lucia", "Anders", "Mei", "Tariq", "Noor", "Viktor", "Esme", "Dario", "Freya", "Hugo"];
const LAST = ["Hartmann", "Delacroix", "Nakamura", "Bianchi", "Osei", "Kowalski", "Marlowe", "Vargas", "Lindgren", "Haddad", "Sorensen", "Petrov", "Moreau", "Adeyemi", "Castillo", "Fischer", "Tanaka", "Rossi", "Novak", "Quinn"];
const CO = [["brightwave", "Brightwave"], ["harborlane", "Harbor Lane"], ["fernhill", "Fernhill"], ["cobaltworks", "Cobalt Works"], ["tidepool", "Tidepool"], ["lumenfield", "Lumen Field"], ["oakandstone", "Oak & Stone"], ["quillpost", "Quillpost"], ["rivermint", "Rivermint"], ["pinecrest", "Pinecrest"], ["driftwood", "Driftwood"], ["saltmarsh", "Saltmarsh"]];
const SUBJ = ["Quick intro from Northwind", "Following up on our call", "Proposal for the spring campaign", "Brand refresh ideas", "Thanks for the meeting", "Case study you asked about", "Next steps for the website", "Pricing options attached", "Catching up this week", "Workshop invitation", "Notes from Tuesday", "Your launch timeline"];
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const pad = (n) => String(n).padStart(2, "0");

const isoDayOffset = (d) => { const x = new Date(NOW); x.setDate(x.getDate() - d); return x; };
const atHour = (base, h, m = 0) => { const x = new Date(base); x.setHours(0, 0, 0, 0); x.setTime(x.getTime() + (h * 60 + m) * 60000); return x; };

const used = new Set();
const mk = () => {
  for (; ;) {
    const f = pick(FIRST), l = pick(LAST), [dom, company] = pick(CO);
    const email = `${f}.${l}@${dom}.example`.toLowerCase();
    if (!used.has(email)) { used.add(email); return { email, name: `${f} ${l}`, company }; }
  }
};

const emails = [];
const counts = { maya: 0 };
for (const p of PEOPLE) {
  const perDay = p.role === "owner" ? [1, 2] : p.role === "admin" ? [2, 3] : [1, 3];
  for (let d = 21; d >= 0; d--) {
    const day = isoDayOffset(d);
    const wk = day.getDay();
    const weekend = wk === 0 || wk === 6;
    if (weekend && !(d === 0 && p.role === "owner")) continue;
    if (p.role !== "owner" && rnd() < 0.08) continue;
    const n = weekend ? 2 : perDay[0] + Math.floor(rnd() * (perDay[1] - perDay[0] + 1));
    for (let i = 0; i < n; i++) {
      const r = mk();
      const sent = atHour(day, 9 + Math.floor(rnd() * 8), Math.floor(rnd() * 60));
      if (sent > NOW) continue;
      emails.push({ id: id(12), token: randomBytes(12).toString("hex"), owner: uid[p.email], ownerEmail: p.email, ...r, label: pick(SUBJ), sent, age: d });
    }
  }
}
const mine = emails.filter((e) => e.ownerEmail === owner.email && e.age >= 3 && e.age <= 8);
for (const e of mine.slice(0, 4)) e.followDue = new Date(NOW.getTime() - (1 + rnd() * 4) * 3600000);
while (emails.filter((e) => e.followDue).length < 4) {
  const e = emails.find((x) => x.ownerEmail === owner.email && x.age >= 3 && x.age <= 9 && !x.followDue);
  e.followDue = new Date(NOW.getTime() - (1 + rnd() * 4) * 3600000);
}
const star = emails.find((e) => e.ownerEmail === owner.email && e.age >= 1 && e.age <= 3 && !e.followDue);
star.name = "Elena Hartmann"; star.email = "elena.hartmann@brightwave.example"; star.company = "Brightwave";
star.label = "Proposal for the spring campaign";
star.notes = "Elena wants the spring plan before the board meeting. Send the pricing options next.";
star.keep = true;

const eid = {};
for (const e of emails) {
  await q(
    `insert into emails (id, org_id, owner_id, token, recipient_email, recipient_name, label, status, created_at, sent_at, notes, follow_up_at, follow_up_if)
     values ($1,$2,$3,$4,$5,$6,$7,'sent',$8,$8,$9,$10,$11)`,
    [e.id, orgId, e.owner, e.token, e.email, e.name, e.label, e.sent, e.notes ?? null, e.followDue ?? null, e.followDue ? "always" : null],
  );
  eid[e.id] = e;
}

const LEADS = [];
const leadNames = ["Ada Whitfield", "Boris Lemaire", "Camille Duarte", "Dev Malhotra", "Esther Nilsson", "Farid Karimi", "Gwen Abbott", "Hiro Matsuda", "Isla McKenna", "Jules Archer", "Kira Voss", "Lars Engström", "Mila Santos", "Niko Laurent", "Opal Hayes"];
const leadCo = ["Juniper Labs", "Copperfield", "Maple & Main", "Skyline Print", "Northgate Foods", "Blue Harbor", "Atlas Goods", "Wildflower Co", "Granite Peak", "Sundial Studio", "Kettle & Co", "Meridian Works", "Thistle Design", "Lantern House", "Foxglove"];
const titles = ["Marketing Lead", "Founder", "Head of Brand", "Operations Manager", "Creative Director"];
const inds = ["Retail", "Food and drink", "Software", "Health", "Education"];
for (let i = 0; i < 15; i++) {
  const [first, last] = leadNames[i].split(" ");
  LEADS.push({ id: id(12), email: `${first}.${last}@${leadCo[i].toLowerCase().replace(/[^a-z]/g, "")}.example`.toLowerCase(), name: leadNames[i], company: leadCo[i], title: pick(titles), industry: pick(inds), city: pick(["Lisbon", "Austin", "Leeds", "Toronto", "Berlin"]), by: uid[owner.email], created: isoDayOffset(10 - (i % 8)) });
}
const sentPool = emails.filter((e) => !e.keep && e.age >= 1).slice(40, 60);
for (let i = 0; i < 4; i++) {
  const e = sentPool[i]; const L = LEADS[i];
  await q("update emails set recipient_email=$1, recipient_name=$2 where id=$3", [L.email, L.name, e.id]);
  await q("insert into leads (id, org_id, email, name, company, title, industry, city, added_by, created_at, held_by, held_at, email_id, contacted_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)",
    [L.id, orgId, L.email, L.name, L.company, L.title, L.industry, L.city, L.by, L.created, e.owner, e.sent, e.id, e.sent]);
}
const holders = [uid[owner.email], uid[PEOPLE[1].email], uid[PEOPLE[2].email]];
for (let i = 4; i < 7; i++) {
  const L = LEADS[i]; const draft = id(12);
  const held = new Date(NOW.getTime() - (i - 3) * 3600000 * 5);
  await q("insert into emails (id, org_id, owner_id, token, recipient_email, recipient_name, label, status, created_at) values ($1,$2,$3,$4,$5,$6,$7,'draft',$8)",
    [draft, orgId, holders[i - 4], randomBytes(12).toString("hex"), L.email, L.name, "Quick intro from Northwind", held]);
  await q("insert into leads (id, org_id, email, name, company, title, industry, city, added_by, created_at, held_by, held_at, email_id) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)",
    [L.id, orgId, L.email, L.name, L.company, L.title, L.industry, L.city, L.by, L.created, holders[i - 4], held, draft]);
}
await q("insert into leads (id, org_id, email, name, company, title, industry, city, added_by, created_at, held_by, held_at, email_id, contacted_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)",
  [id(12), orgId, star.email, star.name, star.company, "Head of Brand", "Software", "Berlin", uid[owner.email], isoDayOffset(12), star.owner, star.sent, star.id, star.sent]);
for (let i = 7; i < 15; i++) {
  const L = LEADS[i];
  await q("insert into leads (id, org_id, email, name, company, title, industry, city, added_by, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
    [L.id, orgId, L.email, L.name, L.company, L.title, L.industry, L.city, L.by, L.created]);
}

// Follow-ups for Maya's contacted leads. The initiate email holds the thread's next follow-up time, moved on by each
// follow-up sent, and points (follow_up_email_id) at the email sent after it. Most are past due, one is not due yet.
const DAY = 86400000;
const DUE_THREADS = [
  { name: "Petra Lindholm", company: "Cedar & Pine", sends: [6], dueDays: -3 },
  { name: "Omar Rashidi", company: "Bluefin Studio", sends: [4], dueDays: -1 },
  { name: "Selma Brandt", company: "Northline Coffee", sends: [9, 5], dueDays: -2 },
  { name: "Ivo Kessler", company: "Parkway Dental", sends: [14, 10, 4], dueDays: -1 },
  { name: "Lena Moritz", company: "Copper Kettle", sends: [5], dueDays: -0.2, draft: true },
  { name: "Rafael Costa", company: "Brightside Gym", sends: [2], dueDays: 1 },
];
const FU_SUBJ = ["Quick intro from Northwind", "Following up on my last email", "One more thought", "Closing the loop"];
for (const t of DUE_THREADS) {
  const [first, last] = t.name.split(" ");
  const to = `${first}.${last}@${t.company.toLowerCase().replace(/[^a-z]/g, "")}.example`.toLowerCase();
  const ids = t.sends.map(() => id(12));
  const sentAt = t.sends.map((d) => atHour(isoDayOffset(d), 10 + Math.floor(rnd() * 6), Math.floor(rnd() * 60)));
  const due = new Date(NOW.getTime() + t.dueDays * DAY);
  for (let i = 0; i < ids.length; i++) {
    const root = i === 0;
    const last = i === ids.length - 1;
    // The initiate has the thread's due time; each earlier follow-up kept its own, done when the next was sent.
    const followUpAt = root ? due : last ? due : new Date(sentAt[i].getTime() + 3 * DAY);
    const doneAt = root || last ? null : sentAt[i + 1];
    await q(
      `insert into emails (id, org_id, owner_id, token, recipient_email, recipient_name, label, subject, status, created_at, sent_at,
         type, step, thread_id, follow_up_at, follow_up_if, follow_up_done_at)
       values ($1,$2,$3,$4,$5,$6,$7,$7,'sent',$8,$8,$9,$10,$11,$12,'always',$13)`,
      [ids[i], orgId, uid[owner.email], randomBytes(12).toString("hex"), to, t.name, FU_SUBJ[Math.min(i, FU_SUBJ.length - 1)], sentAt[i],
        root ? "initiate" : "follow-up", i + 1, root ? null : ids[i - 1], followUpAt, doneAt],
    );
  }
  // Each email points at the one sent after it, once both are in.
  for (let i = 0; i < ids.length - 1; i++) await q("update emails set follow_up_email_id = $1 where id = $2", [ids[i + 1], ids[i]]);
  if (t.draft) {
    // A follow-up written but not sent yet: the list offers "Finish draft".
    await q(
      `insert into emails (id, org_id, owner_id, token, recipient_email, recipient_name, label, subject, status, created_at, type, step, thread_id, follow_up_if)
       values ($1,$2,$3,$4,$5,$6,$7,$7,'draft',$8,'follow-up',$9,$10,'always')`,
      [id(12), orgId, uid[owner.email], randomBytes(12).toString("hex"), to, t.name, "Following up on my last email", new Date(NOW.getTime() - 3600000), ids.length + 1, ids[ids.length - 1]],
    );
  }
  await q("insert into leads (id, org_id, email, name, company, title, industry, city, added_by, created_at, held_by, held_at, email_id, contacted_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)",
    [id(12), orgId, to, t.name, t.company, pick(titles), pick(inds), pick(["Lisbon", "Austin", "Leeds", "Toronto", "Berlin"]), uid[owner.email], isoDayOffset(t.sends[0] + 2), uid[owner.email], sentAt[0], ids[0], sentAt[0]]);
}

const ownerId = uid[owner.email];
const notes = [
  ["lead", "Elena Hartmann is contacted", "Brightwave · locked for you on the lead list", "/leads", 14, false],
  ["follow_up", "5 follow-ups are ready today", "No reply yet? A short nudge might help.", "/", 95, false],
  ["team", "Priya Raman moved up to 2nd place", "Bronze league, this week", "/leaderboard", 260, true],
  ["share", "Daniel Okafor shared an email with you", "A note about the Fernhill proposal", "/shares", 600, true],
];
for (const [kind, title, body, href, mins, read] of notes) {
  const at = new Date(NOW.getTime() - mins * 60000);
  await q("insert into notifications (id, org_id, user_id, kind, title, body, href, read_at, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)", [id(16), orgId, ownerId, kind, title, body, href, read ? at : null, at]);
}
const sharable = emails.find((e) => e.owner === uid[PEOPLE[1].email] && e.age >= 2);
await q("insert into shares (id, org_id, created_by, kind, target_id, recipient_user_id, message) values ($1,$2,$3,'email',$4,$5,$6)",
  [id(16), orgId, uid[PEOPLE[1].email], sharable.id, ownerId, "Got a quick reply on this one, worth copying the subject line."]);

// Templates the "Log an email" form can start from.
const TEMPLATES = [
  ["Intro after a referral", "Quick intro from Northwind", "Hi [first_name],\n\n[referrer] mentioned [company] is planning a refresh. We help teams like yours ship a brand in six weeks.\n\nWorth a 20-minute call next week?"],
  ["Proposal follow-up", "Following up on the proposal", "Hi [first_name],\n\nChecking in on the proposal for [company]. Happy to walk through the options on a call."],
  ["Thanks for the meeting", "Thanks for today", "Hi [first_name],\n\nThanks for the time today. As promised, here are the next steps."],
];
for (const [name, subject, body] of TEMPLATES) {
  await q("insert into email_templates (id, org_id, name, subject, body, created_by) values ($1,$2,$3,$4,$5,$6)", [id(16), orgId, name, subject, body, ownerId]);
}

// A campaign running now, with a team target and a target per person.
const dayStr = (d) => { const x = new Date(NOW); x.setDate(x.getDate() + d); return x.toLocaleDateString("en-CA"); };
const campId = id(16);
await q("insert into campaigns (id, org_id, name, tag, starts_on, ends_on, created_by) values ($1,$2,$3,null,$4::date,$5::date,$6)", [campId, orgId, "December outreach push", dayStr(-14), dayStr(16), ownerId]);
await q("insert into campaign_targets (id, campaign_id, kind, target) values ($1,$2,'email',140)", [id(16), campId]);
for (const p of PEOPLE) {
  await q("insert into campaign_member_targets (id, campaign_id, user_id, kind, target) values ($1,$2,$3,'email',$4)", [id(16), campId, uid[p.email], p.role === "owner" ? 30 : 36]);
}

const tot = (await q("select count(*) c, count(*) filter (where status = 'sent') s from emails where org_id=$1", [orgId])).rows[0];
console.log("emails", tot, "demo email", star.id);
console.log("DEMO LOGIN", owner.email, PASSWORD);
await client.end();
