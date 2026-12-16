import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { EmailDetail } from "@/components/email/EmailDetail";
import { EmailChainTree } from "@/components/email/EmailChainTree";
import { FollowUpCard } from "@/components/email/FollowUpCard";
import { Markdown } from "@/components/Markdown";
import { ShareCard } from "@/components/Share";
import { TimeZoneNote } from "@/components/When";
import { EmailGuide } from "@/components/tour/PageGuides";
import { requireUser } from "@/lib/auth";
import { seenGuide } from "@/lib/tours/seen";
import { iso } from "@/lib/format";
import { POINTS_SENT } from "@/lib/game";
import { LEAD_HOLD_DAYS } from "@/lib/leads";
import { baseUrl } from "@/lib/request";
import { ctxOf, service } from "@/server/services/base";
import { EmailService } from "@/server/services/email.service";
import { ArrivalMoments } from "@/components/touch/ArrivalMoments";
import { EMAIL_TYPE_HELP, EMAIL_TYPE_LABEL, subjectLine } from "@/lib/email-type";

export default async function EmailPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  const data = await (await service(EmailService)).detail(ctxOf(me), id);
  if (!data) notFound();
  const { email, readOnly } = data;
  const guideSeen = await seenGuide(me.id, "email-detail");

  const base = baseUrl(await headers());
  const sent = Boolean(email.sentAt);
  const isMine = email.ownerId === me.id;
  const displayName = email.recipientName || email.recipientEmail;
  const firstName = email.recipientName?.split(" ")[0] || "";
  const subject = subjectLine(email);

  const notes = email.notes && !readOnly ? (
    <section className="card" aria-labelledby="notes-heading" data-tour="email-notes">
      <div className="card-head">
        <h2 id="notes-heading">Notes</h2>
        <span className="aside">Only you and your admin see these</span>
      </div>
      <Markdown text={email.notes} className="md-pad" />
    </section>
  ) : null;

  // Empty subject and text: it was written outside the app, so there's nothing to show.
  const text = email.subject.trim() || email.body.trim() ? (
    <section className="card" aria-labelledby="text-heading">
      <div className="card-head">
        <h2 id="text-heading">The email</h2>
        {email.templateName && <span className="aside">From the {email.templateName} template</span>}
      </div>
      <div className="em-text">
        <p className="em-text-subject">{subject || "No subject added"}</p>
        {email.body.trim() ? <Markdown text={email.body} className="em-text-body" /> : <p className="small muted">No text added.</p>}
      </div>
    </section>
  ) : null;

  const next = data.chain.find((c) => c.previousEmailId === email.id) ?? null;
  // A close ends the chain, so nothing follows on from it.
  const followCard =
    isMine && sent && email.type !== "close" ? (
      <FollowUpCard
        emailId={email.id}
        pick={{ parentId: email.id, recipient: email.recipientEmail, step: email.step + 1, name: firstName || displayName, subject }}
        reminder={{ at: iso(email.followUpAt) ?? null, doneAt: iso(email.followUpDoneAt) ?? null }}
        nextId={next?.id ?? null}
        repliedAt={iso(email.repliedAt) ?? null}
      />
    ) : null;
  const chainCard = data.chain.length > 1 ? <EmailChainTree emails={data.chain} currentId={email.id} /> : null;

  const held = data.lead && isMine && data.lead.heldAt && !data.lead.contactedAt && !sent ? data.lead : null;
  const moments = (
    <ArrivalMoments
      userId={me.id}
      emailId={email.id}
      mine={isMine}
      sent={sent}
      name={firstName || displayName}
      lead={held ? { name: held.company || held.name || held.email, contact: held.name || held.email } : null}
      holdDays={LEAD_HOLD_DAYS}
      step={email.step}
      createdAt={iso(email.createdAt) ?? null}
    />
  );

  return (
    <EmailDetail
      moments={moments}
      guide={<EmailGuide seen={guideSeen} sent={sent} mine={isMine} readOnly={readOnly} />}
      emailId={email.id}
      sentAt={iso(email.sentAt) ?? null}
      scheduledTime={iso(email.scheduledTime) ?? null}
      status={email.status}
      head={{
        back: readOnly
          ? { href: "/shares", label: "Shared with you" }
          : { href: isMine ? "/" : `/?user=${email.ownerId}`, label: isMine ? "Home" : `${email.ownerName}'s emails` },
        title: displayName,
        sub: (
          <>
            <span className={`fu-step-pill em-type em-type-${email.type}`} style={{ marginLeft: 0, marginRight: 8 }} title={EMAIL_TYPE_HELP[email.type]}>
              {EMAIL_TYPE_LABEL[email.type]}
            </span>
            {email.recipientName ? `${email.recipientEmail} · ` : ""}
            {subject || "No subject added"}
          </>
        ),
      }}
      steps={{
        firstName: firstName || "this person",
        worth: `Worth ${POINTS_SENT} point${isMine ? "" : ` to ${email.ownerName.split(" ")[0]}`} once it's sent.`,
      }}
      share={readOnly ? null : <ShareCard emailId={email.id} shareUrl={email.shareToken ? `${base}/share/${email.shareToken}` : null} />}
      readOnly={readOnly}
      notes={notes}
      text={text}
      deleteBlocked={next ? "A later email follows on from this one, so it can't be deleted. Delete that one first." : null}
      followUp={followCard}
      chain={chainCard}
      detailsNote={<TimeZoneNote className="quiet-note" />}
      recipientEmail={email.recipientEmail}
      sentBy={isMine ? undefined : email.ownerName}
      leadName={data.lead ? data.lead.company || data.lead.name || data.lead.email : null}
      pointsOwner={isMine ? undefined : email.ownerName.split(" ")[0]}
      forLead={email.forLead}
    />
  );
}
