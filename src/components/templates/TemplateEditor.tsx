"use client";

import { useActionState, useId, useRef, useState, type KeyboardEvent } from "react";
import { saveTemplate, type TemplateFormState } from "@/app/template-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { DEFAULT_TEMPLATE_TYPE, MAX_TEMPLATE_BODY, MAX_TEMPLATE_NAME, MAX_TEMPLATE_SUBJECT, MERGE_FIELDS, TEMPLATE_TYPES } from "@/lib/templates";
import { MergeText } from "./MergeText";

type Initial = { name: string; type?: string; subject: string; body: string };

const LEAD_FIELDS = MERGE_FIELDS.filter((f) => !f.key.startsWith("my_"));
const MY_FIELDS = MERGE_FIELDS.filter((f) => f.key.startsWith("my_"));

/** Counter that only speaks up once the text is getting long. */
function Count({ n, max, id }: { n: number; max: number; id: string }) {
  if (n < max * 0.8) return null;
  return (
    <span id={id} className={`tmpl-count${n >= max ? " tmpl-count-full" : ""}`}>
      {n.toLocaleString("en")} / {max.toLocaleString("en")}
    </span>
  );
}

export function TemplateEditor({
  id = "",
  initial,
  onSaved,
  onCancel,
}: {
  id?: string;
  initial?: Initial;
  onSaved?: () => void;
  onCancel?: () => void;
}) {
  const [state, action] = useActionState(
    async (prev: TemplateFormState, form: FormData) => {
      const r = await saveTemplate(id, prev, form);
      if (r.saved) onSaved?.();
      return r;
    },
    {} as TemplateFormState,
  );
  const uid = useId();
  const f = (k: string) => `tmpl-${k}-${uid}`;
  const body = useRef<HTMLTextAreaElement>(null);
  const subject = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<"subject" | "body">("body");
  const [text, setText] = useState({ subject: initial?.subject ?? "", body: initial?.body ?? "" });

  function insert(key: string) {
    const el = target === "subject" ? subject.current : body.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    el.setRangeText(`{{${key}}}`, start, end, "end");
    setText((t) => ({ ...t, [target]: el.value }));
    el.focus();
  }

  function onKeyDown(e: KeyboardEvent<HTMLFormElement>) {
    if (e.key === "Escape" && onCancel) {
      e.preventDefault();
      onCancel();
    }
  }

  const hasPreview = text.subject.trim() || text.body.trim();

  return (
    <form action={action} className="tmpl-form" onKeyDown={onKeyDown} aria-describedby={state.error ? f("err") : undefined}>
      <div className="field">
        <label htmlFor={f("name")}>Name</label>
        <input
          id={f("name")}
          name="name"
          className="input"
          required
          maxLength={MAX_TEMPLATE_NAME}
          defaultValue={initial?.name}
          placeholder="First hello"
          autoComplete="off"
          aria-describedby={f("name-hint")}
        />
        <span id={f("name-hint")} className="hint">
          Only your team sees this. Pick something easy to find later.
        </span>
      </div>
      <fieldset className="field tpl-type">
        <legend>Type</legend>
        <div className="tpl-type-opts">
          {TEMPLATE_TYPES.map((t) => (
            <label key={t.key} className="tpl-type-opt">
              <input type="radio" name="type" value={t.key} defaultChecked={(initial?.type ?? DEFAULT_TEMPLATE_TYPE) === t.key} />
              <span>{t.label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="field">
        <div className="tmpl-label-row">
          <label htmlFor={f("subject")}>Subject</label>
          <Count n={text.subject.length} max={MAX_TEMPLATE_SUBJECT} id={f("subject-count")} />
        </div>
        <input
          ref={subject}
          id={f("subject")}
          name="subject"
          className="input"
          maxLength={MAX_TEMPLATE_SUBJECT}
          defaultValue={initial?.subject}
          placeholder="A quick idea for {{company}}"
          autoComplete="off"
          onFocus={() => setTarget("subject")}
          onInput={(e) => {
            // Read it now: React clears currentTarget before the updater runs.
            const value = e.currentTarget.value;
            setText((t) => ({ ...t, subject: value }));
          }}
        />
      </div>

      <div className="field">
        <div className="tmpl-label-row">
          <label htmlFor={f("body")}>Text</label>
          <Count n={text.body.length} max={MAX_TEMPLATE_BODY} id={f("body-count")} />
        </div>
        <textarea
          ref={body}
          id={f("body")}
          name="body"
          className="input tmpl-textarea"
          rows={10}
          maxLength={MAX_TEMPLATE_BODY}
          defaultValue={initial?.body}
          placeholder={"Hi {{first_name}},\n\nI saw {{company}} in {{city}}…\n\n{{my_first_name}}"}
          onFocus={() => setTarget("body")}
          onInput={(e) => {
            // Read it now: React clears currentTarget before the updater runs.
            const value = e.currentTarget.value;
            setText((t) => ({ ...t, body: value }));
          }}
        />
      </div>

      <div className="tmpl-fields" role="group" aria-labelledby={f("fields-lbl")}>
        <p id={f("fields-lbl")} className="tmpl-fields-lbl">
          Insert a merge field into the <strong>{target === "subject" ? "subject" : "text"}</strong>
        </p>
        <div className="tmpl-field-set">
          <span className="tmpl-field-group" aria-hidden="true">
            Lead
          </span>
          {LEAD_FIELDS.map((m) => (
            <button key={m.key} type="button" className="tmpl-insert" onClick={() => insert(m.key)} aria-label={`Insert ${m.label}, for example ${m.example}`}>
              <span aria-hidden="true" className="tmpl-insert-brace">
                {"{ }"}
              </span>
              {m.label}
            </button>
          ))}
        </div>
        <div className="tmpl-field-set">
          <span className="tmpl-field-group" aria-hidden="true">
            You
          </span>
          {MY_FIELDS.map((m) => (
            <button key={m.key} type="button" className="tmpl-insert" onClick={() => insert(m.key)} aria-label={`Insert ${m.label}, for example ${m.example}`}>
              <span aria-hidden="true" className="tmpl-insert-brace">
                {"{ }"}
              </span>
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {hasPreview && (
        <section className="tmpl-preview" aria-label="Preview with a sample lead">
          <p className="tmpl-preview-lbl">Preview with a sample lead</p>
          {text.subject.trim() && (
            <p className="tmpl-preview-subject">
              <MergeText text={text.subject} sample />
            </p>
          )}
          {text.body.trim() && (
            <div className="tmpl-preview-body">
              <MergeText text={text.body} sample />
            </div>
          )}
        </section>
      )}

      {state.error && (
        <p id={f("err")} className="tmpl-error" role="alert">
          {state.error}
        </p>
      )}

      <div className="tmpl-form-actions">
        <SubmitButton className="a-btn a-btn-sm" pendingText="Saving…">
          {id ? "Save changes" : "Save template"}
        </SubmitButton>
        {onCancel && (
          <button type="button" className="a-btn a-btn-sm a-btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
        <span className="tmpl-form-note">Nothing is sent from here.</span>
      </div>
    </form>
  );
}
