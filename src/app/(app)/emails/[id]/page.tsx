import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { EmailDetail } from "@/components/email/EmailDetail";
import { ChainTimeline } from "@/components/email/ChainTimeline";
import { FollowUpCard } from "@/components/email/FollowUpCard";
import { Markdown } from "@/components/Markdown";
import { ShareCard } from "@/components/Share";
import { TimeZoneNote } from "@/components/When";
import { EmailGuide } from "@/components/tour/PageGuides";
import { requireUser } from "@/lib/auth";
import { seenGuide } from "@/lib/tours/seen";
import { iso } from "@/lib/format";
import { POINTS_LEAD, POINTS_SENT } from "@/lib/game";
import { LEAD_HOLD_DAYS } from "@/lib/leads";
import { baseUrl } from "@/lib/request";
import { ctxOf, service } from "@/server/services/base";
import { EmailService } from "@/server/services/email.service";
import { ArrivalMoments } from "@/components/touch/ArrivalMoments";

export default async function EmailPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser();
  const { id } = await params;
  // Only an email of this organization, and only the sender's own, an admin's, or one shared with this person (read-only).
  const data = await (await service(EmailService)).detail(ctxOf(me), id);
  if (!data) notFound();
  const { email, readOnly } = data;
  const guideSeen = await seenGuide(me.id, "email-detail");

  const base = baseUrl(await headers());
  const sent = Boolean(email.sentAt);
  const isMine = email.ownerId === me.id;
  const displayName = email.recipientName || email.recipientEmail;
  const firstName = email.recipientName?.split(" ")[0] || "";

  // The pieces below are all built here, on the server. EmailDetail decides which ones to
  // show, so it can flip between "sent" and "not sent" the moment a button is pressed.
  const notes = email.notes && !readOnly ? (
    <section className="card" aria-labelledby="notes-heading" data-tour="email-notes">
      <div className="card-head">
        <h2 id="notes-heading">Notes</h2>
        <span className="aside">Only you and your admin see these</span>
      </div>
      <Markdown text={email.notes} className="md-pad" />
    </section>
  ) : null;

  // Follow-ups: the card is for the sender, on a sent email. The chain shows to anyone who can see the email.
  const next = data.chain.find((c) => c.step === email.step + 1) ?? null;
  const followCard =
    isMine && sent ? (
      <FollowUpCard
        emailId={email.id}
        pick={{ parentId: email.id, recipient: email.recipientEmail, step: email.step + 1, name: firstName || displayName, subject: email.label }}
        reminder={{ at: iso(email.followUpAt) ?? null, doneAt: iso(email.followUpDoneAt) ?? null }}
        nextId={next?.id ?? null}
      />
    ) : null;
  const chainCard = data.chain.length > 1 ? <ChainTimeline steps={data.chain} currentId={email.id} /> : null;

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
      status={email.status}
      head={{
        back: readOnly
          ? { href: "/shares", label: "Shared with you" }
          : { href: isMine ? "/" : `/?user=${email.ownerId}`, label: isMine ? "Home" : `${email.ownerName}'s emails` },
        title: displayName,
        sub: (
          <>
            {email.recipientName ? `${email.recipientEmail} · ` : ""}
            {email.label || "No subject added"}
          </>
        ),
      }}
      steps={{
        firstName: firstName || "this person",
        worth: email.forLead
          ? `Worth ${POINTS_SENT + POINTS_LEAD} points${isMine ? "" : ` to ${email.ownerName.split(" ")[0]}`} once it's sent: it's to a lead from the list.`
          : `Worth ${POINTS_SENT} point${isMine ? "" : ` to ${email.ownerName.split(" ")[0]}`} once it's sent.`,
      }}
      share={readOnly ? null : <ShareCard emailId={email.id} shareUrl={email.shareToken ? `${base}/share/${email.shareToken}` : null} />}
      readOnly={readOnly}
      notes={notes}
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
