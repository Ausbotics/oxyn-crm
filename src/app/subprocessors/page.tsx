import Link from "next/link";
import "../styles/legal.css";

export const metadata = { title: "Subprocessors · OxynCRM" };

const ROWS = [
  {
    name: "Neon",
    purpose: "Hosts the Postgres database where all OxynCRM data is stored.",
    data: "Everything in the app: accounts, organizations, leads, notes, logged emails, follow-ups, goals, scores, notifications and the audit log.",
    where: "unconfirmed — fill in region",
  },
  {
    name: "Vercel",
    purpose: "Hosts and runs the app, and keeps request logs.",
    data: "Data passing through each request, plus request logs such as IP address, browser and time.",
    where: "unconfirmed — fill in region",
  },
  {
    name: "Dodo Payments",
    purpose: "Takes payment as merchant of record for paid plans.",
    data: "Billing name and email, and subscription details. Card details go straight to Dodo Payments, not to us.",
    where: "unconfirmed — fill in region",
  },
  {
    name: "Resend",
    purpose: "Sends the emails that remind people of their own pending todos.",
    data: "The person's name and email address, their organization's name and the text of their pending todos.",
    where: "unconfirmed — fill in region",
  },
  {
    name: "Slack (only if your team connects it)",
    purpose: "Receives the digests your team chose to send to its own Slack channel.",
    data: "Lead names, email addresses and companies included in digests.",
    where: "unconfirmed — fill in region",
  },
];

export default function SubprocessorsPage() {
  return (
    <main className="legal" id="main">
      <p className="legal-back">
        <Link href="/">Back to OxynCRM</Link>
      </p>
      <h1>Subprocessors</h1>
      <p className="legal-updated">Last updated: [Effective date]</p>
      <p className="legal-lead">
        These are the only outside services that receive personal data from OxynCRM. There is no analytics and no advertising, so none of those are here.
      </p>

      <h2>The list</h2>
      <div className="legal-table-wrap">
        <table className="legal-table">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">What it does</th>
              <th scope="col">Data it receives</th>
              <th scope="col">Where</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((r) => (
              <tr key={r.name}>
                <th scope="row">{r.name}</th>
                <td data-label="What it does">{r.purpose}</td>
                <td data-label="Data it receives">{r.data}</td>
                <td data-label="Where">{r.where}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>About Slack</h2>
      <p>
        Slack only gets data if your organization connects a Slack webhook in its settings. The webhook address is stored encrypted. Removing it stops the digests.
      </p>

      <h2>When this list changes</h2>
      <p>
        We will update this page and tell organization owners before a new subprocessor starts handling personal data, so you have time to object, as set out in our <Link href="/dpa">Data Processing Addendum</Link>. Questions: [Contact email].
      </p>

      <p className="legal-see">
        See also: <Link href="/privacy">Privacy policy</Link> · <Link href="/terms">Terms of service</Link> · <Link href="/dpa">Data Processing Addendum</Link> · <Link href="/cookies">Cookies</Link>
      </p>
    </main>
  );
}
