"use client";

import { useActionState, useRef, useState } from "react";
import { saveTemplate, type TemplateFormState } from "@/app/template-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { DEFAULT_TEMPLATE_TYPE, MAX_TEMPLATE_BODY, MAX_TEMPLATE_NAME, MAX_TEMPLATE_SUBJECT, MERGE_FIELDS, TEMPLATE_TYPES } from "@/lib/templates";

type Initial = { name: string; type?: string; subject: string; body: string };

export function TemplateEditor({ id = "", initial, onSaved, onCancel }: { id?: string; initial?: Initial; onSaved?: () => void; onCancel?: () => void }) {
  const [state, action] = useActionState(
    async (prev: TemplateFormState, form: FormData) => {
      const r = await saveTemplate(id, prev, form);
      if (r.saved) onSaved?.();
      return r;
    },
    {} as TemplateFormState,
  );
  const body = useRef<HTMLTextAreaElement>(null);
  const subject = useRef<HTMLInputElement>(null);
  const [target, setTarget] = useState<"subject" | "body">("body");

  function insert(key: string) {
    const el = target === "subject" ? subject.current : body.current;
    if (!el) return;
    const text = `{{${key}}}`;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    el.setRangeText(text, start, end, "end");
    el.focus();
  }

  return (
    <form action={action} className="tpl-form">
      <div className="field">
        <label htmlFor={`tpl-name-${id}`}>Name</label>
        <input id={`tpl-name-${id}`} name="name" className="input" required maxLength={MAX_TEMPLATE_NAME} defaultValue={initial?.name} placeholder="First hello" />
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
        <label htmlFor={`tpl-subject-${id}`}>Subject</label>
        <input ref={subject} id={`tpl-subject-${id}`} name="subject" className="input" maxLength={MAX_TEMPLATE_SUBJECT} defaultValue={initial?.subject} placeholder="A quick idea for {{company}}" onFocus={() => setTarget("subject")} />
      </div>
      <div className="field">
        <label htmlFor={`tpl-body-${id}`}>Text</label>
        <textarea ref={body} id={`tpl-body-${id}`} name="body" className="input" rows={12} maxLength={MAX_TEMPLATE_BODY} defaultValue={initial?.body} placeholder={"Hi {{first_name}},\n\nI saw {{company}} in {{city}}…\n\n{{my_first_name}}"} onFocus={() => setTarget("body")} />
      </div>
      <div className="tpl-fields" role="group" aria-label="Add a merge field">
        <span className="small muted">Add to the {target === "subject" ? "subject" : "text"}:</span>
        {MERGE_FIELDS.map((f) => (
          <button key={f.key} type="button" className="a-btn a-btn-sm a-btn-ghost" data-tip={`Fills in with e.g. ${f.example}`} onClick={() => insert(f.key)}>
            {f.label}
          </button>
        ))}
      </div>
      {state.error && (
        <p className="tt-error" role="alert">
          {state.error}
        </p>
      )}
      <div className="fu-actions">
        <SubmitButton className="a-btn a-btn-sm" pendingText="Saving…">
          {id ? "Save changes" : "Save template"}
        </SubmitButton>
        {onCancel && (
          <button type="button" className="a-btn a-btn-sm a-btn-ghost" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
