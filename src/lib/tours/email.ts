import type { TourStep } from "@/components/tour/types";
import { closeShare, openShare } from "./helpers";

/** What the viewer may do with this email (the same values the page works out). */
export type EmailFlags = {
  /** The email is marked as sent. */
  sent: boolean;
  /** It is the viewer's own email. */
  mine: boolean;
  /** A teammate shared it for looking only. */
  readOnly: boolean;
};

export function emailOverview(f: EmailFlags): TourStep[] {
  const steps: TourStep[] = [{ anchor: "email-head", title: "One email", description: "Who it went to, its subject and where it stands: not sent yet, or sent.", side: "bottom" }];
  if (!f.readOnly) {
    steps.push(
      { anchor: "email-steps", title: "Two steps to send it", description: "Write and send your message from Gmail as usual, then come back and press <b>I've sent it</b>.", side: "right" },
    );
  }
  steps.push(
    { anchor: "email-stats", title: "What it earned", description: "The points this email earned and when it was sent. An email to a lead from the shared list earns more.", side: "bottom" },
  );
  if (!f.readOnly && f.sent && f.mine) {
    steps.push({ anchor: "email-followup", title: "Follow up", description: "Set a reminder to write again, or press <b>Write follow-up</b> to start the next email right away.", side: "left" });
  }
  steps.push({ anchor: "email-details", title: "The details", description: "When it was sent, the address, and whether it is to a lead.", side: "left" });
  if (!f.readOnly) {
    steps.push({ anchor: "email-share", title: "Share it", description: "Send a look-only link to anyone, or share with a teammate. Your private notes are never included.", side: "left" });
  }
  return steps;
}

/** Task: send a logged email (not sent yet). */
export function sendGuide(): TourStep[] {
  return [
    { anchor: "email-step-copy", title: "1. Send it from Gmail", description: "Write your message in Gmail and send it to this person, the same way you always do. OxynCRM never sends email for you.", side: "right" },
    { anchor: "email-step-sent", title: "2. Then come back", description: "Press <b>I've sent it</b>. Only then does it count and earn points, and if your follow-up reminders are on, the reminder clock starts. Changed your mind? Just leave it as it is.", side: "right" },
    { anchor: "email-details", title: "Then wait for a reply", description: "Replies come to your Gmail. If nobody answers, your follow-up reminder tells you when to write again.", side: "left" },
  ];
}

/** Task: follow up on a sent email (the sender only). */
export function followUpOnEmailGuide(): TourStep[] {
  return [
    { anchor: "email-followup", title: "The follow-up card", description: "It holds your reminder and the button to write the next email.", side: "left" },
    { anchor: "email-followup-body", title: "Choose when to be reminded", description: "Pick in 2 days, in 3 days, in a week, or a date. Press <b>Set reminder</b> to save it. When a reminder is set you can <b>Change</b> it, <b>Snooze</b> it, or mark it <b>Done</b>.", side: "left" },
    { anchor: "email-followup-write", title: "Write the follow-up", description: "This opens the Log an email form with this person already filled in. It makes a new email, joined to this one so the whole chain is easy to follow. Only the person who sent the email can do this, and only after it is marked as sent.", side: "left" },
    { anchor: "email-chain", title: "Your follow-up history", description: "Every follow-up you send to this person is listed here, in order.", side: "top" },
  ];
}

/** Task: share these results. */
export function shareEmailGuide(): TourStep[] {
  return [
    { anchor: "email-share-btn", title: "Open the share panel", description: "Press <b>Share</b>. Nothing is shared until you choose a link or a teammate.", side: "left", prepare: () => closeShare("email-share-btn") },
    { anchor: "share-link", title: "A link anyone can open", description: "Choose when it runs out, then press <b>Copy public link</b>. People with the link can look but not change anything, and they never see your notes. <b>Stop sharing</b> switches it off.", side: "left", prepare: () => openShare("email-share-btn") },
    { anchor: "share-mate", title: "Or share with a teammate", description: "Pick a teammate, add a short message if you like, and press <b>Send to teammate</b>. They find it under <b>Shared</b>, then <b>Shared with me</b>.", side: "left", prepare: () => openShare("email-share-btn") },
  ];
}

/** Task: undo or delete. */
export function undoDeleteGuide(f: EmailFlags): TourStep[] {
  return [
    ...(f.sent ? [{ anchor: "email-undo", title: "Mark as not sent", description: "Sent it by mistake or did not send it after all? This puts it back to not sent. Press <b>I've sent it</b> again when it really goes out.", side: "left" as const }] : []),
    { anchor: "email-delete", title: "Delete", description: "Removes this email and its history for good. You press twice, so a slip will not delete it. If you only want to stop being reminded, use the follow-up card instead.", side: "left" },
  ];
}
