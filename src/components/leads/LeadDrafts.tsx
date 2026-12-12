"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { createDraft, discardDraft, saveDraft, type DraftFormState } from "@/app/draft-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { Select } from "@/components/Select";
import { SubmitButton } from "@/components/SubmitButton";
import { MAX_DRAFT_BODY, MAX_DRAFT_SUBJECT, type EmailDraftStatus } from "@/lib/email-drafts";
import { templateTypeLabel, templateTypeOrder } from "@/lib/templates";
import { EMAIL_TYPE_HELP, EMAIL_TYPE_LABEL } from "@/lib/email-type";
import type { EmailType } from "@/domain/types";

export type DraftItem = {
  id: string;
  subject: string;
  body: string;
  status: EmailDraftStatus;
  type: EmailType;
  /** Written here in the app; otherwise it was logged from Gmail and its text isn't kept. */
  written: boolean;
  templateName: string | null;
  author: string | null;
  when: string;
  canChange: boolean;
  /** The text as it will be sent: the body, ending with the author's signature. */
  text: string;
  /** Whether the author has a signature; placeholder when it is only a stand-in. */
  signed: boolean;
  placeholder: boolean;
  unfilled: string[];
};

/** A word to drop into a draft: the lead's name, the company's name, a service. */
export type Keyword = { group: string; label: string; value: string };

export function LeadDrafts({
  leadId,
  templates,
  items,
  mySignature,
  keywords,
}: {
  leadId: string;
  templates: { id: string; name: string; type: string }[];
  items: DraftItem[];
  mySignature: { fullName: string; title: string; placeholder?: boolean } | null;
  keywords: Keyword[];
}) {
  const [state, action] = useActionState(createDraft.bind(null, leadId), {} as DraftFormState);
  // Templates in sequence order (Initiate, Follow-ups, Close), each showing its type, then a blank email.
  const templateOptions = [
    ...[...templates].sort((a, b) => templateTypeOrder(a.type) - templateTypeOrder(b.type)).map((t) => ({ value: t.id, label: t.name, hint: templateTypeLabel(t.type) })),
    { value: "", label: "Blank email" },
  ];
  const [editing, setEditing] = useState<string | null>(null);
  // The "New draft" button: closing an editor or deleting a draft brings it back into view.
  const top = useRef<HTMLDivElement>(null);
  const toTop = () => top.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  // Sent emails are in the chains above; only emails still in draft are listed here.
  const drafts = items.filter((d) => d.status === "draft");
  // A new draft opens straight in the editor.
  useEffect(() => {
    if (state.id) setEditing(state.id);
  }, [state.id, state.saved]);

  return (
    <div className="tpl-pad">
      <form action={action} className="tpl-form">
        <div className="field">
          <label id="draft-template-label" htmlFor="draft-template">Start from</label>
          <Select
            id="draft-template"
            name="template_id"
            aria-labelledby="draft-template-label"
            defaultValue={templateOptions[0].value}
            options={templateOptions}
            searchPlaceholder="Find a template…"
          />
          <span className="hint">
            The template is filled with this lead&apos;s details and signed with your signature. Edit it below; the agent then sends it as written.
            A follow-up or close template carries on from the last email sent to this lead.
          </span>
        </div>
        {state.error && (
          <p className="tt-error" role="alert">
            {state.error}
          </p>
        )}
        <div ref={top} className="fu-actions draft-top">
          <SubmitButton className="a-btn a-btn-sm" pendingText="Drafting…">
            New draft
          </SubmitButton>
        </div>
        {mySignature ? (
          <p className="small muted">
            New drafts are signed as {mySignature.fullName}, {mySignature.title}, Oxyn{mySignature.placeholder ? " (a placeholder until your real signature is added)" : ""}.
          </p>
        ) : (
          <p className="small muted">You have no signature set up yet, so the agent won&apos;t send your drafts until one is added.</p>
        )}
      </form>

      {drafts.length > 0 && (
        <ul className="tpl-list" style={{ marginTop: 16 }}>
          {drafts.map((d) => (
            <li key={d.id} className="tpl-item draft-item">
              <div className="tpl-head">
                <strong>
                  {d.subject || "(no subject)"}
                  <span className={`fu-step-pill em-type em-type-${d.type}`} title={EMAIL_TYPE_HELP[d.type]}>
                    {EMAIL_TYPE_LABEL[d.type]}
                  </span>
                </strong>
                <span className="small muted">
                  Draft · {d.author ?? "Someone"} · {d.when}
                  {d.templateName ? ` · from ${d.templateName}` : ""}
                </span>
              </div>
              {!d.written ? (
                <p className="small muted">
                  Logged from Gmail, so its text isn&apos;t kept here. <Link href={`/emails/${d.id}`}>Open it</Link>
                </p>
              ) : editing === d.id ? (
                <DraftEditor
                  item={d}
                  leadId={leadId}
                  keywords={keywords}
                  onDone={() => setEditing(null)}
                  onCancel={() => {
                    setEditing(null);
                    toTop();
                  }}
                />
              ) : (
                <>
                  <pre className="tpl-body">{d.text}</pre>
                  {d.unfilled.length > 0 && <p className="small tt-error">Fill in {d.unfilled.join(", ")} before it can be sent.</p>}
                  {!d.signed && <p className="small muted">No signature for the author yet; the agent won&apos;t send this.</p>}
                  {d.placeholder && <p className="small muted">Signed with a placeholder signature until the real one is added.</p>}
                  {d.canChange && (
                    <div className="fu-actions">
                      <button type="button" className="a-btn a-btn-sm a-btn-ghost" onClick={() => setEditing(d.id)}>
                        Edit
                      </button>
                      <form action={discardDraft.bind(null, d.id, leadId)} onSubmit={toTop}>
                        <ConfirmButton label="Discard" confirmLabel="Click again to delete it" pendingText="Deleting…" className="a-btn a-btn-sm a-btn-ghost" />
                      </form>
                    </div>
                  )}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DraftEditor({ item, leadId, keywords, onDone, onCancel }: { item: DraftItem; leadId: string; keywords: Keyword[]; onDone: () => void; onCancel: () => void }) {
  const subject = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLTextAreaElement>(null);
  const [target, setTarget] = useState<"subject" | "body">("body");
  const groups = [...new Set(keywords.map((k) => k.group))];

  function insert(text: string) {
    const el = target === "subject" ? subject.current : body.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    el.setRangeText(text, start, end, "end");
    el.focus();
  }

  const [state, action] = useActionState(async (prev: DraftFormState, form: FormData) => {
    const r = await saveDraft(item.id, leadId, prev, form);
    if (r.saved) onDone();
    return r;
  }, {} as DraftFormState);
  return (
    <form action={action} className="tpl-form">
      <div className="field">
        <label htmlFor={`draft-subject-${item.id}`}>Subject</label>
        <input ref={subject} id={`draft-subject-${item.id}`} name="subject" className="input" maxLength={MAX_DRAFT_SUBJECT} defaultValue={item.subject} onFocus={() => setTarget("subject")} />
      </div>
      <div className="field">
        <label htmlFor={`draft-body-${item.id}`}>Text</label>
        <textarea ref={body} id={`draft-body-${item.id}`} name="body" className="input draft-body" rows={18} maxLength={MAX_DRAFT_BODY} defaultValue={item.text} onFocus={() => setTarget("body")} autoFocus />
        <span className="hint">Your signature is at the end. Keep it there; if it&apos;s removed, it is added back when the email is sent.</span>
      </div>
      {keywords.length > 0 && (
        <div className="draft-keywords" role="group" aria-label="Insert a keyword">
          <span className="small muted">Click to add to the {target === "subject" ? "subject" : "text"}:</span>
          {groups.map((g) => (
            <div className="draft-kw-row" key={g}>
              <span className="draft-kw-group">{g}</span>
              {keywords
                .filter((k) => k.group === g)
                .map((k) => (
                  <button key={`${k.label}-${k.value}`} type="button" className="draft-kw" title={k.label} onMouseDown={(e) => e.preventDefault()} onClick={() => insert(k.value)}>
                    {k.value}
                  </button>
                ))}
            </div>
          ))}
        </div>
      )}
      {state.error && (
        <p className="tt-error" role="alert">
          {state.error}
        </p>
      )}
      <div className="fu-actions">
        <SubmitButton className="a-btn a-btn-sm" pendingText="Saving…">
          Save draft
        </SubmitButton>
        <button type="button" className="a-btn a-btn-sm a-btn-ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
