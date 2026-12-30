import Link from "next/link";
import "../styles/legal.css";

export const metadata = { title: "Privacy · OxynCRM" };

export default function PrivacyPage() {
  return (
    <main className="legal" id="main">
      <p className="legal-back">
        <Link href="/">Back to OxynCRM</Link>
      </p>
      <h1>Privacy policy</h1>
      <p className="legal-updated">Last updated: [Effective date]</p>
      <p className="legal-lead">
        This page explains what OxynCRM stores, why, who else sees it, how long we keep it and what you can ask us to do with it. We have kept it plain on purpose. OxynCRM is run by [Legal entity name], [Registered address] (&ldquo;we&rdquo;, &ldquo;us&rdquo;).
      </p>

      <h2>Two kinds of data, two roles</h2>
      <p>
        <strong>Your account.</strong> When you sign up or are invited, we decide how your account details are used. For this data we are the controller.
      </p>
      <p>
        <strong>Your team&rsquo;s leads.</strong> Teams add people they sell to: names, work emails, companies, phone numbers, notes and tags. Your organization decides what goes in and why. For that data your organization is the controller and we are its processor: we only handle it to run OxynCRM for your team, as set out in our <Link href="/dpa">Data Processing Addendum</Link>. If you are a lead in someone&rsquo;s list and want to ask about it, please contact the organization that added you. If you are not sure who that is, write to us and we will pass your request on.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Account details:</strong> your name, email address and password. We never store the password itself, only a bcrypt hash of it.</li>
        <li><strong>Organization details:</strong> the organization name, who is a member, and each member&rsquo;s role (owner, admin or member).</li>
        <li><strong>What your team puts in:</strong> leads, notes, tags, custom fields, todos, follow-up reminders, campaign trackers, goals and targets.</li>
        <li><strong>Emails you log:</strong> when you tell OxynCRM you sent an email from Gmail, we store that record. OxynCRM does not connect to Gmail, read your inbox or send email to your leads for you.</li>
        <li><strong>Activity in the app:</strong> scores for the weekly leaderboard and league, notifications, and an audit log of important changes (for example who changed a role or deleted a lead).</li>
        <li><strong>Billing:</strong> if your organization pays, our payment provider handles the card. We receive the billing name, email and the state of the subscription, never full card numbers.</li>
        <li><strong>Technical data:</strong> a sign-in cookie, and the request logs our hosting provider keeps (such as IP address, browser and time), which help us keep the service running and safe.</li>
        <li><strong>Remembered settings:</strong> things like light or dark mode, only if you say yes on the <Link href="/cookies">Cookies</Link> page.</li>
      </ul>
      <p>We do not use advertising, outside analytics or tracking pixels, and we do not sell or share personal data for advertising.</p>

      <h2>Why we use it, and on what basis</h2>
      <ul>
        <li><strong>To run the service you signed up for</strong> (accounts, sign-in, your team&rsquo;s workspace, reminders, leaderboard): this is needed to perform our contract with you or your organization.</li>
        <li><strong>To take payment</strong> and keep billing records: contract, and our legal duty to keep financial records.</li>
        <li><strong>To keep OxynCRM secure</strong> (request logs, rate limits, the audit log): our legitimate interest in protecting the service and its users.</li>
        <li><strong>To send Slack digests</strong>, only if your team connects a Slack webhook: on your organization&rsquo;s instructions.</li>
        <li><strong>To email you your pending todos</strong>: needed to provide the service. You can change how often, or turn it off, in Settings.</li>
        <li><strong>To remember your settings</strong> in this browser: your consent, which you can change at any time on the <Link href="/cookies">Cookies</Link> page.</li>
        <li><strong>To meet the law</strong>, for example answering a valid legal request: legal obligation.</li>
      </ul>

      <h2>Who else handles it</h2>
      <p>
        A short list of service providers helps us run OxynCRM: database hosting, app hosting, payments, an email service that sends todo reminders, and Slack if your team turns it on. The full list, with what each one receives, is on our <Link href="/subprocessors">Subprocessors</Link> page. We do not send any data to an analytics company or ad network, because we do not use any.
      </p>

      <h2>How long we keep it</h2>
      <ul>
        <li>Account and lead data stays until you or your organization delete it.</li>
        <li>Expired sign-in sessions are removed after they expire.</li>
        <li>Invites that were used or expired, and share links that expired or were turned off, are removed 30 days after they end.</li>
        <li>Notifications are removed after 90 days.</li>
        <li>Audit log entries are removed after 365 days.</li>
        <li>When something is deleted it leaves the live database straight away. Copies in our hosting provider&rsquo;s backups disappear as those backups roll off on the provider&rsquo;s schedule.</li>
        <li>Billing records may be kept longer where tax or accounting law requires it.</li>
      </ul>

      <h2>Your rights</h2>
      <p>Depending on where you live, you can ask to see, correct, export or delete your personal data, to object to or limit how we use it, and to withdraw consent you gave. Many of these you can do yourself:</p>
      <ul>
        <li><strong>Export:</strong> owners and admins can export the organization&rsquo;s data as CSV.</li>
        <li><strong>Delete your account:</strong> from Settings.</li>
        <li><strong>Delete the organization:</strong> the organization owner can do this, which removes its leads and records.</li>
        <li><strong>Change cookie choices:</strong> on the <Link href="/cookies">Cookies</Link> page.</li>
      </ul>
      <p>
        For anything else, email [Contact email]. We will answer within one month (or the time your local law sets), and may need to confirm it is really you first. We will not treat you differently for using your rights. If the request is about lead data your organization controls, we will help your organization answer it.
      </p>

      <h3>Europe and the UK (GDPR and UK GDPR)</h3>
      <p>
        The legal bases above are the ones we rely on under the GDPR and UK GDPR. You have the rights of access, rectification, erasure, restriction, portability and objection, and you may complain to your local data protection authority (in the UK, the Information Commissioner&rsquo;s Office). We would welcome the chance to sort it out with you first.
      </p>

      <h3>California (CCPA as amended by the CPRA)</h3>
      <p>
        In the last 12 months we have collected the categories listed under &ldquo;What we collect&rdquo;: identifiers (name, email, IP address), commercial information (subscription and billing state), internet activity (request logs) and professional information (lead details your team adds). We use them only for the purposes above. We do not sell personal information or share it for cross-context behavioural advertising, and we do not use sensitive personal information to infer things about you. You can ask to know, delete or correct your information, and you can use an authorised agent. We will not discriminate against you for doing so.
      </p>

      <h3>India (Digital Personal Data Protection Act, 2023)</h3>
      <p>
        Where the DPDP Act applies, we process your account data for the purposes above and, where consent is the basis, you may withdraw it as easily as you gave it. You can ask for a summary of your data and who it has been shared with, ask us to correct, complete, update or erase it, and nominate someone to act for you if you die or cannot act. For grievances, contact our grievance officer at [Contact email]. If you are not satisfied with our answer, you may complain to the Data Protection Board of India.
      </p>

      <h2>Moving data between countries</h2>
      <p>
        Our providers may store or handle data outside the country you live in, including in the United States. Where data leaves the EEA, the UK or Switzerland, we rely on the European Commission&rsquo;s Standard Contractual Clauses (with the UK addendum where needed) or another lawful transfer mechanism. Where each provider stores data is listed on the <Link href="/subprocessors">Subprocessors</Link> page.
      </p>

      <h2>Keeping it safe</h2>
      <p>
        All traffic uses TLS, and browsers are told to always use it (HSTS). Passwords and link tokens are stored only as hashes. Slack webhook addresses are encrypted with AES-256-GCM. Access inside each organization follows roles, each organization sees only its own data, and important changes are written to an audit log. No system is perfectly secure, but if something goes wrong we will tell the people affected as the law requires.
      </p>

      <h2>Children</h2>
      <p>OxynCRM is a work tool for businesses. It is not meant for anyone under 18, and we do not knowingly collect data about children. If you think a child has given us data, email [Contact email] and we will delete it.</p>

      <h2>Contact</h2>
      <p>
        [Legal entity name], [Registered address]. Email: [Contact email].
      </p>

      <h2>Changes to this policy</h2>
      <p>
        If we change this policy we will update the date at the top. If a change matters, we will tell organization owners in the app before it takes effect.
      </p>

      <p className="legal-see">
        See also: <Link href="/terms">Terms of service</Link> · <Link href="/dpa">Data Processing Addendum</Link> · <Link href="/subprocessors">Subprocessors</Link> · <Link href="/cookies">Cookies</Link>
      </p>
    </main>
  );
}
