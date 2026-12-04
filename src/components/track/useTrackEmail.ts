"use client";

import { usePathname } from "next/navigation";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { createEmail, findLastSent, trackSettings, type TrackState } from "@/app/actions";
import { templatesForTrack } from "@/app/template-actions";
import { asNotes, fillTemplate, type MergeField } from "@/lib/templates";
import type { LastSent } from "@/lib/lead-claim";
import type { LeadPick } from "@/lib/leads";
import { followUpLine, type FollowUpPick } from "@/lib/follow-up-time";
import { isEmail } from "@/lib/format";
import { subjectOf } from "@/lib/notes";
import { OPEN_EVENT, type OpenDetail } from "./events";

function firstLine(lead: LeadPick) {
  const who = lead.name?.trim().split(/\s+/)[0] || lead.email;
  return `Email to ${who}${lead.company ? ` at ${lead.company}` : ""}\n\n`;
}

type Reminder = { auto: boolean; days: number };

/** The line under "What kind of email": says what the follow-up choice will do. */
function helperText(o: {
  followUp: FollowUpPick | null;
  lead: LeadPick | null;
  kind: "new" | "follow";
  reminder: Reminder | null;
  address: string;
  looking: boolean;
  lookupReady: boolean;
  lookFailed: boolean;
  last: LastSent | null | undefined;
}): string {
  const { followUp, lead, kind, reminder, address, looking, lookupReady, lookFailed, last } = o;
  if (followUp) return `Follow-up ${followUp.step} to ${followUp.name}${followUp.subject?.trim() ? ` · after “${followUp.subject.trim()}”` : ""}`;
  if (lead || kind === "new") {
    if (!reminder) return "";
    if (!reminder.auto) return "No follow-up reminder (you turned it off in Settings)";
    return `We'll remind you to follow up in ${reminder.days} ${reminder.days === 1 ? "day" : "days"}.`;
  }
  if (!isEmail(address)) return "Type their email address and we'll find your earlier email to them.";
  if (lookFailed) return "Couldn't look that up. Click out of the address box to try again.";
  if (looking || !lookupReady) return "Looking for your earlier email…";
  if (last) return `Follow-up ${last.step + 1} to ${last.name}${last.subject?.trim() ? ` · after “${last.subject.trim()}”` : ""}`;
  return "You haven't emailed this person yet, so this will be a new email";
}

/**
 * Everything the "Log an email" pop-up knows: whether it is open, the lead or follow-up it started from, what was typed,
 * the look-up of an earlier email, the follow-up choice, and the result of saving.
 */
export function useTrackEmail() {
  const [open, setOpen] = useState(false);
  const [openCount, setOpenCount] = useState(0);
  const [lead, setLead] = useState<LeadPick | null>(null);
  const [followUp, setFollowUp] = useState<FollowUpPick | null>(null);
  const [recipient, setRecipient] = useState("");
  const [notes, setNotes] = useState("");
  const [touched, setTouched] = useState(false);
  // New email or Follow-up (only a free choice when the pop-up was opened plain).
  const [kind, setKind] = useState<"new" | "follow">("new");
  const [reminder, setReminder] = useState<Reminder | null>(null);
  // The latest sent email to the address that was looked up (null = never emailed).
  const [found, setFound] = useState<{ address: string; last: LastSent } | null>(null);
  const [looking, setLooking] = useState(false);
  // The address whose look-up failed, so the helper line can say so instead of waiting forever.
  const [lookFailedFor, setLookFailedFor] = useState<string | null>(null);
  // The team's saved templates, fetched the first time the pop-up opens.
  const [tpl, setTpl] = useState<Awaited<ReturnType<typeof templatesForTrack>> | null>(null);
  const [tplMissing, setTplMissing] = useState<MergeField[]>([]);
  const [state, action] = useActionState<TrackState, FormData>(createEmail, {});
  // The result that was already on screen when the pop-up last opened. Its message is old news.
  const [staleState, setStaleState] = useState<TrackState | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const path = usePathname();
  // What the open handler needs to see, without re-attaching the listener every keystroke.
  const live = useRef({ lead, followUp, recipient, notes, state });
  live.current = { lead, followUp, recipient, notes, state };
  // What was typed by hand, set aside while a lead is on screen so the two never mix.
  const manual = useRef({ recipient: "", notes: "" });

  useEffect(() => {
    const show = (e: Event) => {
      const detail = (e as CustomEvent<{ lead?: LeadPick; followUp?: FollowUpPick }>).detail;
      const next: LeadPick | null = detail?.lead ?? null;
      const nextFollow: FollowUpPick | null = detail?.followUp ?? null;
      const cur = live.current;
      if (nextFollow) {
        if (!cur.lead && !cur.followUp) manual.current = { recipient: cur.recipient, notes: cur.notes };
        const sameOne = cur.followUp?.parentId === nextFollow.parentId;
        const typedOwn = sameOne && cur.notes !== followUpLine(nextFollow);
        setLead(null);
        setFollowUp(nextFollow);
        setRecipient(nextFollow.recipient);
        if (!typedOwn) setNotes(followUpLine(nextFollow));
      } else if (next) {
        if (!cur.lead && !cur.followUp) manual.current = { recipient: cur.recipient, notes: cur.notes };
        const sameLead = cur.lead?.id === next.id;
        const typedOwn = sameLead && cur.notes !== firstLine(next);
        setFollowUp(null);
        setLead(next);
        setRecipient(next.email);
        if (!typedOwn) setNotes(firstLine(next));
      } else if (cur.lead || cur.followUp) {
        // Back to a plain open: bring back what was typed by hand before the lead or follow-up.
        setLead(null);
        setFollowUp(null);
        setRecipient(manual.current.recipient);
        setNotes(manual.current.notes);
      }
      setTouched(false);
      setStaleState(cur.state);
      setOpenCount((n) => n + 1);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);

  // The person's own reminder settings, fetched the first time the pop-up opens.
  useEffect(() => {
    if (!open || reminder) return;
    let cancelled = false;
    trackSettings().then((r) => !cancelled && setReminder(r), () => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, reminder]);

  useEffect(() => {
    if (!open || tpl) return;
    let cancelled = false;
    templatesForTrack().then((r) => !cancelled && setTpl(r), () => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, tpl]);

  // With a lead the address is fixed, so start in the notes instead.
  useEffect(() => {
    if (open && (lead || followUp)) bodyRef.current?.querySelector("textarea")?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCount]);

  // After saving, the app moves to the new email's steps page: close and clear the form.
  useEffect(() => {
    setOpen(false);
    setLead(null);
    setFollowUp(null);
    setRecipient("");
    setNotes("");
    setTouched(false);
    setKind("new");
    setFound(null);
    manual.current = { recipient: "", notes: "" };
  }, [path]);

  const address = recipient.trim().toLowerCase();
  const plain = !lead && !followUp;
  const asFollowUp = followUp ? true : plain && kind === "follow";
  const lookupReady = found?.address === address;
  // The earlier email this one follows, when the address was looked up and one was found.
  const earlier = plain && kind === "follow" && lookupReady ? found.last : null;

  async function look() {
    if (!plain || kind !== "follow" || !isEmail(address) || found?.address === address) return;
    setLooking(true);
    setLookFailedFor(null);
    try {
      const last = await findLastSent(address);
      setFound({ address, last });
    } catch {
      setFound(null);
      setLookFailedFor(address);
    } finally {
      setLooking(false);
    }
  }
  // Switching to Follow-up with an address already typed looks it up straight away.
  useEffect(() => {
    if (kind === "follow") void look();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind]);

  const helper = helperText({ followUp, lead, kind, reminder, address, looking, lookupReady, lookFailed: lookFailedFor === address, last: found?.last });

  function dropLead() {
    setLead(null);
    setRecipient("");
    manual.current = { recipient: "", notes: manual.current.notes };
    setTimeout(() => emailRef.current?.focus(), 0);
  }

  /** Fills a saved template in for this lead (or this follow-up's person) and puts it in the notes. */
  function applyTemplate(id: string) {
    const t = tpl?.templates.find((x) => x.id === id);
    if (!t) return;
    const who = lead
      ? { name: lead.name, company: lead.company, title: lead.title, city: lead.city, country: lead.country, industry: lead.industry, email: lead.email }
      : { name: followUp?.name ?? null, email: recipient.trim() };
    const me = { name: tpl?.me ?? "" };
    const subject = fillTemplate(t.subject, who, me);
    const body = fillTemplate(t.body, who, me);
    setNotes(asNotes(subject.text, body.text));
    setTplMissing([...new Set([...subject.missing, ...body.missing])]);
  }

  const subject = useMemo(() => subjectOf(notes), [notes]);
  const emailError = !recipient.trim()
    ? "Enter their email address."
    : !isEmail(recipient.trim())
      ? "That email address doesn't look right. It should look like priya@acme.com."
      : undefined;
  const fresh = state !== staleState; // results from before this open don't show again
  const shownEmailError = touched ? emailError : fresh ? state.errors?.recipient : undefined;

  return {
    open, setOpen, lead, followUp, recipient, setRecipient, notes, setNotes, setTouched, kind, setKind, state, action,
    templates: tpl?.templates ?? [], applyTemplate, tplMissing,
    emailRef, bodyRef, plain, asFollowUp, earlier, helper, look, dropLead, subject, emailError, fresh, shownEmailError,
  };
}

export type TrackEmailApi = ReturnType<typeof useTrackEmail>;
