// Replace the lead list with the top 20 leads from the live leads page.
// Users, members and the organization are kept: only the org's leads are deleted and re-added.
// Run with: node --env-file=.env scripts/demo/seed-leads.mjs [org-slug]
import pg from "pg";
import { randomBytes } from "node:crypto";

const DB = process.env.DATABASE_URL;
if (!DB) throw new Error("DATABASE_URL is not set. Run with: node --env-file=.env scripts/demo/seed-leads.mjs");
const host = new URL(DB).hostname;
if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host)) throw new Error("Refusing to run: database host is " + host + ", not localhost");

// [name, email, company, title, city, country, industry]
const LEADS = [
  ["Marvin Bowe", "mbowe@biophiliapartners.com", "Biophilia Partners", "Managing Director", "Philadelphia", "United States", "marketing & advertising"],
  ["Shabbir Nagpurwala", "shabbir@evysaif.com", "Evysaif Research & Medical Affairs Solutions", "Managing Director", "Baramati", "India", "research"],
  ["Ted Kaminer", "ted.kaminer@excelptrs.com", "Excel Partners LLC", "Managing Director", "New York", "United States", "investment banking"],
  ["John Gonzalez", "john.gonzalez@solanum-medcomms.com", "Solanum Medical Communications Ltd.", "Managing Director", "Manchester", "United Kingdom", "pharmaceuticals"],
  ["Xavier Navarro", "xavier.navarro@cmedc.net", "CMC Continuing Medical Communication", "Managing Director", "Barcelona", "Spain", "e-learning"],
  ["Elena Chico Bsc", "elena.chico@denebls.es", "DENEB Lifescience Solutions", "Managing Director", "Madrid", "Spain", "marketing & advertising"],
  ["Jeannette Fuller", "jeannette.fuller@koodoohealth.com", "Koodoo", "Managing Director", "Kingston upon Thames", "United Kingdom", "marketing & advertising"],
  ["Ed Hudson", "ed@createhealth.com", "Create Health", "Managing Director", "Bristol", "United Kingdom", "marketing & advertising"],
  ["Emma Donadieu", "emma@elion.nz", "ELION Medical Communications", "Founder & Managing Director", "Havelock North", "New Zealand", "writing & editing"],
  ["Geoff Cable", "geoffcable@evidencelifescience.com", "Evidence Life Science", "Managing Director", "Bratislava", "Slovakia", "pharmaceuticals"],
  ["Elena Mills", "elena.mills@thesalvehealth.com", "The Salve Health", "Co-founder & Managing Director", "Tewkesbury", "United Kingdom", "public relations & communications"],
  ["Jyrki Kurokallio", "jyrki.kurokallio@gc.dental", "GC Nordic", "Managing Director", null, "Finland", "medical devices"],
  ["Venugopalarao Boddepalli", "venugopal@colliculusdataresearch.com", "Colliculus Data Research and Analytics Services Pvt. Ltd.", "Managing Director", "Hyderabad", "India", "research"],
  ["Michael Schug", "michael.schug@ultrabold.com", "ultrabold", "Management", "Mannheim", "Germany", "design"],
  ["Jayne Ellis", "jayne@jemmdx.com", "JEMMDx", "Managing Director", null, "United Kingdom", "management consulting"],
  ["Veronique Cotrel", "veronique.cotrel@onehealthcomms.co.uk", "ONEHealth Communications", "Managing Director", "London", "United Kingdom", "marketing & advertising"],
  ["Arjen Van Willigenburg", "a.vanwilligenburg@t4comms.com", "Terminal 4 Communications", "Managing Director", "Amsterdam", "Netherlands", "writing & editing"],
  ["Rohin Malhotra", "rohin@fixingus.com", "FIXING US", "Managing Director", "Brighton", "United Kingdom", "media production"],
  ["Stacey Moore", "stacey@physicianresources.org", "Physician Resources, LLC", "Managing Director", "Irvington", "United States", "writing & editing"],
  ["James Hollo", "jamesh@medicomsys.com.au", "Medical Communications Systems", "Managing Director", "Adelaide", "Australia", "hospital & health care"],
];

const client = new pg.Client({ connectionString: DB });
await client.connect();
const q = (s, p) => client.query(s, p);

const slug = process.argv[2];
const orgs = (await q("select id, name, slug from organizations" + (slug ? " where slug = $1" : "") + " order by created_at", slug ? [slug] : [])).rows;
if (orgs.length !== 1) throw new Error(slug ? "No organization with slug " + slug : "Found " + orgs.length + " organizations; pass the org slug as an argument");
const org = orgs[0];
const owner = (await q("select user_id from members where organization_id = $1 order by (role = 'owner') desc, created_at limit 1", [org.id])).rows[0]?.user_id ?? null;

await q("begin");
try {
  const gone = await q("delete from leads where org_id = $1", [org.id]);
  const now = Date.now();
  for (let i = 0; i < LEADS.length; i++) {
    const [name, email, company, title, city, country, industry] = LEADS[i];
    // Newest first, in page order.
    const created = new Date(now - i * 60000);
    await q(
      `insert into leads (id, org_id, email, name, company, title, city, country, industry, source, added_by, created_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,'seed',$10,$11)`,
      [randomBytes(6).toString("hex"), org.id, email.toLowerCase(), name, company, title, city, country, industry, owner, created],
    );
  }
  await q("commit");
  console.log(`${org.name} (${org.slug}): removed ${gone.rowCount} leads, added ${LEADS.length}`);
} catch (e) {
  await q("rollback");
  throw e;
} finally {
  await client.end();
}
