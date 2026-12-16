import Link from "next/link";
import "../styles/legal.css";

export const metadata = { title: "Data Processing Addendum · OxynCRM" };

export default function DpaPage() {
  return (
    <main className="legal" id="main">
      <p className="legal-back">
        <Link href="/">Back to OxynCRM</Link>
      </p>
      <h1>Data Processing Addendum</h1>
      <p className="legal-updated">Last updated: [Effective date]</p>
      <p className="legal-lead">
        This addendum forms part of the <Link href="/terms">Terms of service</Link> between [Legal entity name], [Registered address] (&ldquo;processor&rdquo;, &ldquo;we&rdquo;) and the organization using OxynCRM (&ldquo;controller&rdquo;, &ldquo;you&rdquo;). It covers personal data we handle on your behalf, and sets out the terms required by Article 28(3) of the GDPR and the UK GDPR. If it conflicts with the terms, this addendum wins for personal data.
      </p>

      <h2>1. The processing</h2>
      <ul>
        <li><strong>Subject matter:</strong> hosting and running OxynCRM, a shared lead list and sales activity tracker, for your organization.</li>
        <li><strong>Duration:</strong> for as long as your organization uses OxynCRM, and then until the data is deleted as described in section 9.</li>
        <li><strong>Nature and purpose:</strong> storing, showing, organising, searching, exporting and deleting the data your users add, so your team can manage leads, log emails sent from Gmail, set follow-up reminders, track campaigns and goals, and see the weekly leaderboard. If you connect a Slack webhook, sending digests to it.</li>
        <li>
          <strong>Categories of data:</strong> lead names, work email addresses, companies, phone numbers, notes, tags and custom fields; records of emails your users logged; follow-ups; your users&rsquo; names, email addresses, roles and activity in the app.
        </li>
        <li><strong>Data subjects:</strong> your leads and prospects (people at other businesses), and your own users (employees and contractors).</li>
        <li><strong>Special categories:</strong> none are intended. You agree not to add them.</li>
      </ul>

      <h2>2. Your instructions</h2>
      <p>
        We process the data only on your documented instructions. These terms, this addendum and how your users set up and use OxynCRM are your instructions. We will not use the data for our own purposes. If the law makes us process it in another way, we will tell you first unless the law forbids it. If we think an instruction breaks data protection law, we will tell you.
      </p>
      <p>
        You are responsible for having a lawful basis for the data you add and for giving any notices the law requires.
      </p>

      <h2>3. Confidentiality</h2>
      <p>
        Everyone we allow to handle the data is bound by a duty of confidentiality, and only gets the access they need to do their job.
      </p>

      <h2>4. Security</h2>
      <p>
        We take the technical and organisational measures in Annex 1 to protect the data, taking into account the risks, the state of the art and the cost. We may improve them over time, but will not lower the overall level of protection.
      </p>

      <h2>5. Subprocessors</h2>
      <p>
        You give us general written authorisation to use the subprocessors listed on our <Link href="/subprocessors">Subprocessors</Link> page. We will tell you about any planned addition or replacement at least [notice period, e.g. 30] days before it starts, by updating that page and notifying organization owners in the app [or by email to the contact on file]. You may object on reasonable data protection grounds within that time. If we cannot address your objection, you may end the affected service and we will refund any prepaid fees for the unused period.
      </p>
      <p>
        We put data protection terms in place with each subprocessor that are no less protective than this addendum, and we remain responsible to you for their work.
      </p>

      <h2>6. Helping with data subject requests</h2>
      <p>
        Taking into account what the processing involves, we help you answer requests from people using their rights (access, correction, deletion, restriction, portability, objection). Much of this you can do yourself in the app: owners and admins can export data as CSV and can edit or delete leads. If a data subject contacts us directly about your data, we will pass the request to you and not answer it ourselves unless you ask us to.
      </p>

      <h2>7. Helping with your other duties</h2>
      <p>
        We give you reasonable help, using the information available to us, with security, data protection impact assessments and prior consultation with a supervisory authority, as Articles 32 to 36 of the GDPR require.
      </p>

      <h2>8. Personal data breaches</h2>
      <p>
        If we become aware of a personal data breach affecting your data, we will tell you without undue delay. We will share what we know about what happened, the data and people likely affected, the likely consequences, and what we are doing about it, and add more as we learn it. Telling you is not an admission of fault.
      </p>

      <h2>9. Deletion or return at the end</h2>
      <p>
        Before you stop using OxynCRM, owners and admins can export your data as CSV. When the organization is deleted, its data is removed from our live database straight away, and copies in our hosting provider&rsquo;s backups drop off on that provider&rsquo;s schedule. We keep nothing longer unless the law requires it, and then only for that purpose.
      </p>

      <h2>10. Audits</h2>
      <p>
        We will make available the information you reasonably need to show that we meet Article 28, and allow and contribute to audits, including inspections, by you or an auditor you appoint. To keep this practical, you will first ask in writing at [Contact email], give reasonable notice, keep what you learn confidential, and avoid disrupting the service. Audits happen no more than once a year unless a supervisory authority requires it or there has been a breach. Each side pays its own costs.
      </p>

      <h2>11. International transfers</h2>
      <p>
        Our subprocessors may handle data outside the EEA, the UK or Switzerland, including in the United States. Where that happens without an adequacy decision, the European Commission&rsquo;s Standard Contractual Clauses (Module Two, controller to processor, and Module Three where we pass data to a subprocessor) apply and are incorporated by reference, together with the UK International Data Transfer Addendum for UK data and the needed changes for Swiss data. For the clauses, the governing law and courts are those of [Governing law/jurisdiction for SCCs], the optional docking clause applies, and the annexes are filled in by section 1, Annex 1 and the <Link href="/subprocessors">Subprocessors</Link> page.
      </p>

      <h2>12. Other laws</h2>
      <p>
        Where the CCPA applies, we act as your service provider: we will not sell or share the data, keep or use it for any purpose other than providing OxynCRM, or combine it with other data except as the law allows. Where India&rsquo;s DPDP Act applies, you are the data fiduciary and we are your data processor, and we process the data only under this addendum.
      </p>

      <h2>Annex 1: Security measures</h2>
      <ul>
        <li><strong>Encryption in transit:</strong> all connections use TLS, and browsers are told to always use HTTPS (HSTS).</li>
        <li><strong>Encryption of secrets:</strong> Slack webhook addresses are encrypted with AES-256-GCM before they are stored.</li>
        <li><strong>Passwords and links:</strong> passwords are stored only as bcrypt hashes; the tokens in invite and share links are stored only as hashes.</li>
        <li><strong>Separation:</strong> every organization&rsquo;s data is kept apart, and each request is checked against the signed-in user&rsquo;s organization.</li>
        <li><strong>Role-based access:</strong> owners, admins and members have different permissions inside each organization.</li>
        <li><strong>Audit log:</strong> important changes are recorded, with who made them and when.</li>
        <li><strong>Sessions:</strong> sign-in uses an essential cookie; expired sessions are removed.</li>
        <li><strong>Limited retention:</strong> expired invites and share links are removed 30 days after they end, notifications after 90 days and audit log entries after 365 days.</li>
        <li><strong>Infrastructure:</strong> the database and app run on the providers on the <Link href="/subprocessors">Subprocessors</Link> page, which handle physical security of their data centres.</li>
      </ul>

      <h2>How to sign</h2>
      <p>
        This addendum applies automatically when you accept the <Link href="/terms">Terms of service</Link>. If you need a signed copy, email [Contact email].
      </p>

      <p className="legal-see">
        See also: <Link href="/privacy">Privacy policy</Link> · <Link href="/terms">Terms of service</Link> · <Link href="/subprocessors">Subprocessors</Link> · <Link href="/cookies">Cookies</Link>
      </p>
    </main>
  );
}
