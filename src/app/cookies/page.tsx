import Link from "next/link";
import { ConsentControls } from "@/components/consent/ConsentControls";
import { getConsent } from "@/lib/consent-server";
import "../styles/legal.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Cookies · OxynCRM" };

const ROWS = [
  { name: "oxyn.session_token", kind: "Needed", why: "Keeps you signed in.", howLong: "30 days, or until you sign out" },
  { name: "oxyn.session_data", kind: "Needed", why: "A short copy of your sign-in details, so pages open faster.", howLong: "1 minute" },
  { name: "oxyn_consent", kind: "Needed", why: "Remembers the choice you make on this page.", howLong: "12 months" },
  { name: "oxyn.todo_moves:… (in this browser's storage)", kind: "Needed", why: "Where you have just moved notes on the todo board, until that is saved.", howLong: "About 10 seconds, or until you next open the board" },
  { name: "oxyn_theme", kind: "Remembered settings", why: "Light or dark, if you picked one.", howLong: "12 months" },
  { name: "oxyn_side", kind: "Remembered settings", why: "Whether the left menu is folded.", howLong: "12 months" },
  { name: "oxyn_game_seen:… (in this browser's storage)", kind: "Remembered settings", why: "Which level-ups and stamps you have already seen, so they celebrate once.", howLong: "Until you clear your browser data" },
  { name: "oxyn_live_seen:… (in this browser's storage)", kind: "Remembered settings", why: "Which race places, medals and daily goals you have already seen.", howLong: "Until you clear your browser data" },
];

export default async function CookiesPage() {
  const consent = await getConsent();
  return (
    <main className="legal" id="main">
      <p className="legal-back">
        <Link href="/">Back to OxynCRM</Link>
      </p>
      <h1>Cookies</h1>
      <p className="legal-lead">
        OxynCRM keeps this short on purpose. There are no adverts, no outside scripts and nothing that counts visits. The small files below are everything we store in your browser.
      </p>

      <h2>Your choice</h2>
      <p>The sign-in cookie is always on, because the app cannot work without it. The rest only happens if you say yes. If you say no, the app still works fully: it just starts from its normal look each visit.</p>
      <ConsentControls initial={consent} />

      <h2>What is stored</h2>
      <div className="legal-table-wrap">
        <table className="legal-table">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Kind</th>
              <th scope="col">What it is for</th>
              <th scope="col">How long</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.name}>
                <th scope="row"><code>{r.name}</code></th>
                <td data-label="Kind">{r.kind}</td>
                <td data-label="What it is for">{r.why}</td>
                <td data-label="How long">{r.howLong}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>What we do not do</h2>
      <p>
        No advertising cookies, no outside analytics, and nothing about the emails you write in Gmail. OxynCRM never sends email for you and never watches who reads it. If we ever add a way to count visits, it will stay switched off until you say yes here.
      </p>
    </main>
  );
}
