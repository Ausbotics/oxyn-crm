"use client";

import { useState } from "react";
import { deleteTemplate } from "@/app/template-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { CopyTextButton } from "@/components/Copy";
import { TemplateEditor } from "./TemplateEditor";

export type TemplateItem = { id: string; name: string; subject: string; body: string; mine: boolean; canChange: boolean };

/** The team's templates. Each can be copied as it is (merge fields left in), edited or deleted. */
export function TemplateList({ items }: { items: TemplateItem[] }) {
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <ul className="tpl-list">
      {items.map((t) =>
        editing === t.id ? (
          <li key={t.id} className="tpl-item">
            <TemplateEditor id={t.id} initial={t} onDone={() => setEditing(null)} />
          </li>
        ) : (
          <li key={t.id} className="tpl-item">
            <div className="tpl-head">
              <strong>{t.name}</strong>
              {t.mine && <span className="small muted">Yours</span>}
            </div>
            {t.subject && <p className="small">Subject: {t.subject}</p>}
            <pre className="tpl-body">{t.body}</pre>
            <div className="fu-actions">
              <CopyTextButton text={[t.subject, t.body].filter(Boolean).join("\n\n")} label="Copy" />
              {t.canChange && (
                <>
                  <button type="button" className="a-btn a-btn-sm a-btn-ghost" onClick={() => setEditing(t.id)}>
                    Edit
                  </button>
                  <form action={deleteTemplate.bind(null, t.id)}>
                    <ConfirmButton label="Delete" confirmLabel="Click again to delete" pendingText="Deleting…" className="a-btn a-btn-sm a-btn-ghost" />
                  </form>
                </>
              )}
            </div>
          </li>
        ),
      )}
    </ul>
  );
}
