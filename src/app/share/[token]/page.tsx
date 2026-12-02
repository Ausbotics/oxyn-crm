import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { BrandMark } from "@/components/BrandMark";
import { CardHead, Empty, PageHead, Stat, Stats, StatusTag } from "@/components/ui";
import { TimeZoneNote, When } from "@/components/When";
import "@/components/share.css";
import { getUser } from "@/lib/auth";
import { iso } from "@/lib/format";
import { service } from "@/server/services/base";
import { ShareService, type PublicPage } from "@/server/services/share.service";

// Anyone with the link can see this page, so keep it out of search engines and
// don't send the link address to other sites that the page might link to.
export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

const ROBOT_AGENT = /bot|crawl|spider|preview|slurp|facebookexternalhit|whatsapp|slack|discord|telegram|linkedin|safelinks|proofpoint|mimecast|barracuda|headless|curl|wget|python-requests|go-http-client|node-fetch|axios/i;

/** True for chat-app link previews, virus scanners and prefetches: they open the link without a person looking. */
async function looksAutomated(): Promise<boolean> {
  const h = await headers();
  const purpose = `${h.get("purpose") ?? ""} ${h.get("sec-purpose") ?? ""} ${h.get("x-purpose") ?? ""}`;
  const agent = h.get("user-agent") ?? "";
  return !agent || ROBOT_AGENT.test(agent) || /prefetch|preview/i.test(purpose) || h.has("next-router-prefetch");
}

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const hourName = (h: number) => `${h % 12 === 0 ? 12 : h % 12}${h < 12 ? "am" : "pm"}`;

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="main share-main">
      <div className="brand share-brand">
        <BrandMark />
        OxynCRM
      </div>
      {children}
    </main>
  );
}

export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9A-Za-z]{32}$/.test(token)) notFound();

  // A signed-in sharer looking at their own link is not counted as a view, and neither are link-preview robots and scanners.
  const viewer = await getUser().catch(() => undefined);
  const page = await (await service(ShareService)).openPublic(token, viewer?.id, { countView: !(await looksAutomated()) });
  if (!page) notFound();
  if (page.kind === "leaderboard") return <LeaderboardView page={page} />;
  if (page.kind === "report") return <ReportView page={page} />;
  const email = page.data;
  const displayName = email.recipientName || email.recipientEmail;

  return (
    <Frame>

      <PageHead
        title={displayName}
        tag={<StatusTag status={email.status} />}
        sub={
          <>
            {email.recipientName ? `${email.recipientEmail} · ` : ""}
            {email.label || "No subject added"}
          </>
        }
      />

      <Stats label="About this email" cols={2}>
        <Stat label="Sent" value={<span className="stat-when"><When at={iso(email.sentAt)} fallback="Not yet" /></span>} />
        <Stat label="Email to this person" value={<span className="num">{email.step}</span>} sub={email.step > 1 ? `Follow-up number ${email.step - 1}` : "The first email"} />
      </Stats>
      <TimeZoneNote className="quiet-note" />

      <p className="share-foot">Someone shared this email with you. It was written and sent from their own Gmail. Refresh the page to see anything new.</p>
    </Frame>
  );
}

function LeaderboardView({ page }: { page: Extract<PublicPage, { kind: "leaderboard" }> }) {
  return (
    <Frame>
      <PageHead title="Leaderboard" sub="Everyone's points so far. A read-only look." />
      <section className="card" aria-label="Ranking">
        <CardHead title="Ranking" aside="All time" />
        {page.rows.length === 0 ? (
          <Empty title="Nobody is on the board yet" small>Points show up once emails are sent.</Empty>
        ) : (
          <ol className="pub-list">
            {page.rows.map((r) => (
              <li key={r.name + r.position} className="pub-row">
                <span className="pub-pos">{r.position}</span>
                <span className="pub-name">
                  {r.name}
                  <span className="pub-counts">
                    {r.sent === 0 ? "No emails sent yet" : `${r.sent} sent · ${r.leadEmails} to ${r.leadEmails === 1 ? "a lead" : "leads"}`}
                  </span>
                </span>
                <span className="pub-lvl">Level {r.level}</span>
                <span className="pub-pts">{r.points} pts</span>
              </li>
            ))}
          </ol>
        )}
      </section>
      <p className="share-foot">Someone shared this with you. Refresh the page to see anything new.</p>
    </Frame>
  );
}

function Bars({ values, labels, label }: { values: number[]; labels: [string, string]; label: string }) {
  const max = Math.max(1, ...values);
  return (
    <>
      <div className="pub-bars" role="img" aria-label={label}>
        {values.map((v, i) => (
          <span key={i} className="pub-bar" style={{ height: `${Math.max(2, (v / max) * 100)}%` }} data-tip={`${v} ${v === 1 ? "email" : "emails"}`} />
        ))}
      </div>
      <div className="pub-bar-lbl">
        <span>{labels[0]}</span>
        <span>{labels[1]}</span>
      </div>
    </>
  );
}

function ReportView({ page }: { page: Extract<PublicPage, { kind: "report" }> }) {
  const d = page.data;
  const bestHour = d.sent ? d.sentByHour.indexOf(Math.max(...d.sentByHour)) : null;
  const bestDay = d.sent ? d.sentByWeekday.indexOf(Math.max(...d.sentByWeekday)) : null;
  return (
    <Frame>
      <PageHead title="Team report" sub={`${page.orgName ? `${page.orgName} · ` : ""}the last ${page.days} days. A read-only look.`} />
      <Stats label="Key numbers" cols={4}>
        <Stat label="Emails sent" value={<span className="num">{d.sent}</span>} sub={`in the last ${page.days} days`} />
        <Stat label="Leads contacted" value={<span className="num">{d.leadEmails}</span>} sub="emails to leads from the list" />
        <Stat label="Follow-ups" value={<span className="num">{d.followUps}</span>} sub="later emails in a chain" />
        <Stat label="Busiest time" value={<span className="stat-when">{bestHour === null ? "—" : hourName(bestHour)}</span>} sub={bestDay === null ? "Nothing sent yet" : `${DAYS[bestDay]}s are busiest`} />
      </Stats>
      <section className="card" aria-label="When emails are sent">
        <CardHead title="When emails are sent" aside="By hour of the day" />
        {d.sent === 0 ? <Empty title="Nothing sent yet" small>This fills in once emails are sent.</Empty> : <Bars values={d.sentByHour} labels={["12am", "11pm"]} label="Emails sent by hour of the day" />}
        <p className="quiet-note">Times are in {d.timezone}.</p>
      </section>
      <section className="card" aria-label="Busiest days">
        <CardHead title="Busiest days" aside="By day of the week" />
        {d.sent === 0 ? <Empty title="Nothing sent yet" small>This fills in once emails are sent.</Empty> : <Bars values={d.sentByWeekday} labels={["Sunday", "Saturday"]} label="Emails sent by day of the week" />}
      </section>
      <p className="share-foot">Someone shared this with you. Refresh the page to see anything new.</p>
    </Frame>
  );
}
