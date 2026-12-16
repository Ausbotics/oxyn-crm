import Link from "next/link";
import "../styles/legal.css";

export const metadata = { title: "Terms · OxynCRM" };

export default function TermsPage() {
  return (
    <main className="legal" id="main">
      <p className="legal-back">
        <Link href="/">Back to OxynCRM</Link>
      </p>
      <h1>Terms of service</h1>
      <p className="legal-updated">Last updated: [Effective date]</p>
      <p className="legal-lead">
        These terms are the agreement between [Legal entity name], [Registered address] (&ldquo;we&rdquo;, &ldquo;us&rdquo;) and the organization that uses OxynCRM (&ldquo;you&rdquo;). By creating an organization or joining one, you agree to them. If you accept on behalf of a company, you confirm you are allowed to.
      </p>

      <h2>1. What OxynCRM is</h2>
      <p>
        OxynCRM is a shared lead list and scoreboard for sales teams. Your team keeps leads, logs the emails it sends from Gmail, sets follow-up reminders, tracks campaigns and goals, and competes on a weekly leaderboard. OxynCRM does not connect to Gmail and never sends email for you.
      </p>

      <h2>2. Accounts</h2>
      <ul>
        <li>Each person needs their own account. Keep your password private and tell us at [Contact email] if you think someone else has used your account.</li>
        <li>The person who creates an organization is its owner. Owners and admins control who joins, what roles people have, and the organization&rsquo;s data and billing.</li>
        <li>You must be at least 18 and using OxynCRM for business purposes.</li>
        <li>You are responsible for what happens under your organization&rsquo;s accounts.</li>
      </ul>

      <h2>3. Using it properly</h2>
      <p>You agree not to:</p>
      <ul>
        <li>add personal data about people unless you have a lawful basis to hold and use it (for example legitimate interest for business-to-business sales, or consent), and have given them any notice the law requires;</li>
        <li>use OxynCRM to plan or run outreach that breaks anti-spam or marketing laws, such as CAN-SPAM, the GDPR and ePrivacy rules (including PECR in the UK), CASL or India&rsquo;s telecom and data rules. That includes honouring opt-outs and not emailing people who asked you to stop;</li>
        <li>add special categories of data (health, religion, politics and the like) or data about children;</li>
        <li>break the law, infringe anyone&rsquo;s rights, or upload anything harmful, such as malware;</li>
        <li>try to get into other organizations&rsquo; data, test or break our security without written permission, or put unreasonable load on the service;</li>
        <li>resell, copy or reverse engineer OxynCRM, except where the law lets you.</li>
      </ul>

      <h2>4. Your data stays yours</h2>
      <p>
        Everything your team puts into OxynCRM belongs to your organization. You give us permission to store and handle it only to run, secure and support the service for you. Your organization is the controller of the lead data it adds, and we handle it as your processor under our <Link href="/dpa">Data Processing Addendum</Link>, which forms part of these terms. How we handle account data is explained in our <Link href="/privacy">Privacy policy</Link>.
      </p>
      <p>
        Owners and admins can export the organization&rsquo;s data as CSV at any time. You are responsible for the accuracy and lawfulness of what you add.
      </p>

      <h2>5. Plans, trial and billing</h2>
      <ul>
        <li>Some plans are paid. Prices and what each plan includes are shown in the app before you buy.</li>
        <li>New organizations may get a free trial. When it ends, paid features stop unless you subscribe.</li>
        <li>Payments are handled by Dodo Payments, which acts as merchant of record: it sells the subscription to you, charges you, and handles sales tax and invoices. Its own terms also apply to the payment.</li>
        <li>Subscriptions renew until cancelled. You can cancel at any time and keep access until the end of the paid period. Unless the law says otherwise, payments are not refunded.</li>
        <li>We may change prices for the next billing period, and will tell you in advance.</li>
      </ul>

      <h2>6. Suspension and ending</h2>
      <ul>
        <li>You can stop at any time. The owner can delete the organization, and each person can delete their own account from Settings.</li>
        <li>We may suspend or close an account or organization if it breaks these terms, puts others at risk, or does not pay. Where it is reasonable, we will warn you first and give you a chance to fix it.</li>
        <li>When an organization is deleted, its data leaves our live database straight away and drops out of backups on our hosting provider&rsquo;s schedule. Export anything you want to keep first.</li>
        <li>Sections 4, 7, 8, 9 and 10 keep applying after the agreement ends.</li>
      </ul>

      <h2>7. No promises beyond these terms</h2>
      <p>
        We work hard to keep OxynCRM running and safe, but it is provided &ldquo;as is&rdquo; and &ldquo;as available&rdquo;. To the extent the law allows, we make no other promises, including that it will always be available, free of errors, or fit for a particular purpose. Leaderboards, scores and goals are motivation tools, not records to base pay or employment decisions on.
      </p>

      <h2>8. Limits on liability</h2>
      <p>
        To the extent the law allows: neither side is liable for indirect or consequential loss, or lost profits, revenue or data; and each side&rsquo;s total liability under these terms is capped at the amount you paid us in the 12 months before the claim (or [cap amount for free plans] if you have not paid). These limits do not apply to things the law does not let us limit, such as fraud, or death or injury caused by negligence.
      </p>

      <h2>9. Responsibility for your content</h2>
      <p>
        If someone makes a claim against us because of data you added or the way you used OxynCRM in breach of these terms (for example, emailing people without a lawful basis), you will cover our reasonable costs of that claim.
      </p>

      <h2>10. Law and disputes</h2>
      <p>
        These terms are governed by the laws of [Governing law/jurisdiction], and the courts there have jurisdiction, unless the law where you are says you can use your local courts.
      </p>

      <h2>11. Changes to these terms</h2>
      <p>
        We may update these terms. We will change the date at the top and, for changes that matter, tell organization owners in the app before they take effect. If you keep using OxynCRM afterwards, the new terms apply. If you do not agree, you can stop and delete your organization.
      </p>

      <h2>12. Contact</h2>
      <p>[Legal entity name], [Registered address]. Email: [Contact email].</p>

      <p className="legal-see">
        See also: <Link href="/privacy">Privacy policy</Link> · <Link href="/dpa">Data Processing Addendum</Link> · <Link href="/subprocessors">Subprocessors</Link> · <Link href="/cookies">Cookies</Link>
      </p>
    </main>
  );
}
