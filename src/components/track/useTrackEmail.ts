"use client";

import { usePathname } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { createEmail, findFollowable, trackSettings, type TrackState } from "@/app/actions";
import { templatesForTrack } from "@/app/template-actions";
import { fillTemplate, type MergeField } from "@/lib/templates";
import type { FollowableRecord } from "@/server/repositories/contracts/email";
import type { LeadPick } from "@/lib/leads";
import { followUpLine, type FollowUpPick } from "@/lib/follow-up-time";
import { isEmail } from "@/lib/format";
import { OPEN_EVENT, type OpenDetail } from "./events";

function firstLine(lead: LeadPick) {
  const who = lead.name?.trim().split(/\s+/)[0] || lead.email;
  return `Email to ${who}${lead.company ? ` at ${lead.company}` : ""}\n\n`;
}

type Reminder = { auto: boolean; days: number };

function helperText(o: {
  followUp: FollowUpPick | null;
  asFollowUp: boolean;
  reminder: Reminder | null;
  address: string;
  looking: boolean;
  lookupReady: boolean;
  lookFailed: boolean;
  parent: FollowableRecord | null;
}): string {
  const { followUp, asFollowUp, reminder, address, looking, lookupReady, lookFailed, parent } = o;
  if (followUp) return followUp.subject?.trim() ? `After “${followUp.subject.trim()}”` : "";
  if (!asFollowUp) {
    if (!reminder) return "";
    if (!reminder.auto) return "Follow-up reminders are off in Settings.";
    return `Reminder in ${reminder.days} ${reminder.days === 1 ? "day" : "days"}.`;
  }
  if (!isEmail(address)) return "Enter their address to find the email you're following up.";
  if (lookFailed) return "Lookup failed. Click out of the field to retry.";
  if (looking || !lookupReady) return "Checking for earlier emails…";
  if (parent) return `Follow-up ${parent.tailStep} to ${parent.name}`;
  return "No earlier email to this address that a follow-up can go after. Switch to New email.";
}

function sentDay(d: Date | string) {
  return new Date(d).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
}

export function useTrackEmail() {
  const [open, setOpen] = useState(false);
  const [openCount, setOpenCount] = useState(0);
  const [lead, setLead] = useState<LeadPick | null>(null);
  const [followUp, setFollowUp] = useState<FollowUpPick | null>(null);
  const [recipient, setRecipient] = useState("");
  const [notes, setNotes] = useState("");
  // What was sent, both optional: left empty, the email was written outside the app.
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [touched, setTouched] = useState(false);
  const [kind, setKind] = useState<"new" | "follow">("new");
  const [reminder, setReminder] = useState<Reminder | null>(null);
  const [found, setFound] = useState<{ address: string; list: FollowableRecord[] } | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);
  const [lookFailedFor, setLookFailedFor] = useState<string | null>(null);
  const [tpl, setTpl] = useState<Awaited<ReturnType<typeof templatesForTrack>> | null>(null);
  const [tplMissing, setTplMissing] = useState<MergeField[]>([]);
  const [state, action] = useActionState<TrackState, FormData>(createEmail, {});
  const [staleState, setStaleState] = useState<TrackState | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const live = useRef({ lead, followUp, recipient, notes, subject, body, state });
  live.current = { lead, followUp, recipient, notes, subject, body, state };
  const manual = useRef({ recipient: "", notes: "", subject: "", body: "" });
  const stash = () => {
    const cur = live.current;
    if (!cur.lead && !cur.followUp) manual.current = { recipient: cur.recipient, notes: cur.notes, subject: cur.subject, body: cur.body };
  };

  useEffect(() => {
    const show = (e: Event) => {
      const detail = (e as CustomEvent<OpenDetail>).detail;
      const next: LeadPick | null = detail?.lead ?? null;
      const nextFollow: FollowUpPick | null = detail?.followUp ?? null;
      const cur = live.current;
      if (nextFollow) {
        stash();
        const sameOne = cur.followUp?.parentId === nextFollow.parentId;
        const typedOwn = sameOne && cur.notes !== followUpLine(nextFollow);
        setLead(null);
        setFollowUp(nextFollow);
        setRecipient(nextFollow.recipient);
        if (!typedOwn) setNotes(followUpLine(nextFollow));
        if (!sameOne) {
          setSubject("");
          setBody("");
        }
      } else if (next) {
        stash();
        const sameLead = cur.lead?.id === next.id;
        const typedOwn = sameLead && cur.notes !== firstLine(next);
        setFollowUp(null);
        setLead(next);
        setRecipient(next.email);
        if (!typedOwn) setNotes(firstLine(next));
        if (!sameLead) {
          setSubject("");
          setBody("");
        }
        setKind(detail?.follow ? "follow" : "new");
        setPickedId(detail?.follow?.emailId ?? null);
      } else if (cur.lead || cur.followUp) {
        setLead(null);
        setFollowUp(null);
        setRecipient(manual.current.recipient);
        setNotes(manual.current.notes);
        setSubject(manual.current.subject);
        setBody(manual.current.body);
      }
      setTouched(false);
      setFound(null);
      setStaleState(cur.state);
      setOpenCount((n) => n + 1);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, show);
    return () => window.removeEventListener(OPEN_EVENT, show);
  }, []);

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

  useEffect(() => {
    if (open && (lead || followUp)) bodyRef.current?.querySelector("textarea")?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openCount]);

  useEffect(() => {
    setOpen(false);
    setLead(null);
    setFollowUp(null);
    setRecipient("");
    setNotes("");
    setSubject("");
    setBody("");
    setTouched(false);
    setKind("new");
    setFound(null);
    setPickedId(null);
    manual.current = { recipient: "", notes: "", subject: "", body: "" };
  }, [path]);

  const address = (lead ? lead.email : recipient).trim().toLowerCase();
  const plain = !lead && !followUp;
  const lookupReady = found?.address === address;
  const earlier = lookupReady ? found.list : [];
  // A lead can switch to a follow-up only once you have sent them something it can follow; a typed address
  // is checked when you pick Follow-up or leave the field.
  const canFollow = plain || (!!lead && earlier.length > 0);
  const asFollowUp = followUp ? true : canFollow && kind === "follow";
  // The newest sent email is picked for you; choosing another sticks while it is still in the list.
  const parent = asFollowUp && !followUp ? (earlier.find((x) => x.id === pickedId || x.tailId === pickedId) ?? earlier[0] ?? null) : null;

  async function look() {
    if (followUp || !isEmail(address) || found?.address === address) return;
    if (plain && kind !== "follow") return;
    setLooking(true);
    setLookFailedFor(null);
    try {
      const list = await findFollowable(address);
      setFound({ address, list });
    } catch {
      setFound(null);
      setLookFailedFor(address);
    } finally {
      setLooking(false);
    }
  }
  useEffect(() => {
    if (open) void look();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, openCount, lead?.email]);

  const helper = helperText({ followUp, asFollowUp, reminder, address, looking, lookupReady, lookFailed: lookFailedFor === address, parent });
  const parentOptions = earlier.map((x) => {
    const after = x.tailStep - 1;
    return {
      value: x.id,
      label: x.subject?.trim() || "No subject",
      hint: `Sent ${sentDay(x.sentAt)} · ${after === 0 ? "no follow-ups yet" : `${after} follow-up${after === 1 ? "" : "s"} so far`}`,
    };
  });
  // A follow-up has to name the email it follows.
  const parentError = asFollowUp && !followUp && !parent
    ? lookupReady
      ? "There's no earlier email to follow up. Switch to New email."
      : "Pick the email this follows up."
    : undefined;

  function dropLead() {
    setLead(null);
    setRecipient("");
    manual.current = { ...manual.current, recipient: "" };
    setTimeout(() => emailRef.current?.focus(), 0);
  }

  function applyTemplate(id: string) {
    const t = tpl?.templates.find((x) => x.id === id);
    if (!t) return;
    const who = lead
      ? { name: lead.name, company: lead.company, title: lead.title, city: lead.city, country: lead.country, industry: lead.industry, email: lead.email }
      : { name: followUp?.name ?? null, email: recipient.trim() };
    const me = { name: tpl?.me ?? "" };
    const s = fillTemplate(t.subject, who, me);
    const b = fillTemplate(t.body, who, me);
    setSubject(s.text);
    setBody(b.text);
    setTplMissing([...new Set([...s.missing, ...b.missing])]);
  }

  const emailError = !recipient.trim()
    ? "Enter their email address."
    : !isEmail(recipient.trim())
      ? "That email address doesn't look right. It should look like priya@acme.com."
      : undefined;
  const fresh = state !== staleState;
  const shownEmailError = touched ? emailError : fresh ? state.errors?.recipient : undefined;

  return {
    open, setOpen, lead, followUp, recipient, setRecipient, notes, setNotes, subject, setSubject, body, setBody, setTouched, kind, setKind, state, action,
    templates: tpl?.templates ?? [], applyTemplate, tplMissing,
    emailRef, bodyRef, plain, canFollow, asFollowUp, parent, parentOptions, setPickedId, parentError, parentTouched: touched, helper, look, dropLead, emailError, fresh, shownEmailError,
  };
}

export type TrackEmailApi = ReturnType<typeof useTrackEmail>;
