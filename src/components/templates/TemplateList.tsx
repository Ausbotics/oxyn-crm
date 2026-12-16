"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { deleteTemplate } from "@/app/template-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { CopyTextButton } from "@/components/Copy";
import { CardHead, Empty } from "@/components/ui";
import { MERGE_FIELDS, TEMPLATE_TYPES, templateTypeLabel, templateTypeOrder } from "@/lib/templates";
import { TemplateEditor } from "./TemplateEditor";

export type TemplateItem = { id: string; name: string; type: string; subject: string; body: string; mine: boolean };

type Mode = { kind: "new" } | { kind: "edit"; item: TemplateItem } | { kind: "copy"; item: TemplateItem };

const asText = (t: TemplateItem) => [t.subject, t.body].filter(Boolean).join("\n\n");

/** Text with each {{merge_field}} shown as a small chip. */
function withFields(text: string): ReactNode[] {
  return text.split(/(\{\{\s*[\w.]+\s*\}\})/g).map((part, i) =>
    /^\{\{/.test(part) ? (
      <span className="tpl-field" key={i}>
        {part.replace(/[{}\s]/g, "")}
      </span>
    ) : (
      part
    ),
  );
}

type Peek = { item: TemplateItem; top: number; right: number };

function TypeTag({ type }: { type: string }) {
  return <span className={`tpl-type-tag tpl-t-${type}`}>{templateTypeLabel(type)}</span>;
}

function PreviewBody({ item }: { item: TemplateItem }) {
  return (
    <>
      <div className="tpl-peek-head">
        <strong>{item.name}</strong>
        <span className="tpl-tags">
          <TypeTag type={item.type} />
          {item.mine && <span className="pill pill-blue">Yours</span>}
        </span>
      </div>
      {item.subject && (
        <p className="tpl-peek-subject">
          <span className="k">Subject</span>
          {withFields(item.subject)}
        </p>
      )}
      <div className="tpl-peek-body">{item.body ? withFields(item.body) : <span className="muted">No text</span>}</div>
    </>
  );
}

/** The preview kept open: a modal with the whole template and its actions. Esc, Close or a click outside closes it. */
function PreviewDialog({ item, onClose, actions }: { item: TemplateItem; onClose: () => void; actions: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="tpl-dialog"
      aria-label={`Preview of ${item.name}`}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      <div className="tpl-dialog-in">
        <PreviewBody item={item} />
        <div className="tpl-dialog-acts">
          {actions}
          <button type="button" className="a-btn a-btn-sm a-btn-ghost tpl-dialog-close" onClick={() => ref.current?.close()}>
            Close
          </button>
        </div>
      </div>
    </dialog>
  );
}

/** Hover (or keyboard focus) on a saved template shows the whole of it in a panel beside the list. Wide screens with a mouse only. */
function usePeek() {
  const [peek, setPeek] = useState<Peek | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !peek) return;
    const top = Math.max(16, Math.min(peek.top, window.innerHeight - 16 - el.offsetHeight));
    if (top !== peek.top) el.style.top = `${top}px`;
  }, [peek]);
  const show = (item: TemplateItem, el: HTMLElement) => {
    if (!window.matchMedia("(hover: hover) and (min-width: 961px)").matches) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      const r = el.getBoundingClientRect();
      setPeek({ item, top: r.top, right: window.innerWidth - r.left + 12 });
    }, 220);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    setPeek(null);
  };
  const view = peek && (
    <div ref={box} className="tpl-peek" role="tooltip" style={{ top: peek.top, right: peek.right }}>
      <PreviewBody item={peek.item} />
    </div>
  );
  return { show, hide, view };
}

/** Two panels: the editor on the left, saved templates on the right. Copy puts a template on the clipboard and into the editor as a new one. */
export function TemplateWorkspace({ items }: { items: TemplateItem[] }) {
  const [mode, setMode] = useState<Mode>({ kind: "new" });
  const [round, setRound] = useState(0);
  const editorRef = useRef<HTMLElement>(null);
  const peek = usePeek();
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const pinned = pinnedId ? (items.find((t) => t.id === pinnedId) ?? null) : null;

  // The template being edited was deleted (here or elsewhere): go back to a blank editor.
  const live = mode.kind === "edit" && !items.some((t) => t.id === mode.item.id) ? ({ kind: "new" } as Mode) : mode;

  const load = (next: Mode) => {
    setMode(next);
    setRound((n) => n + 1);
  };

  // After loading a template, bring the editor into view (stacked layout) and put the cursor in the text.
  useEffect(() => {
    if (round === 0 || live.kind === "new") return;
    const box = editorRef.current;
    if (!box) return;
    if (window.matchMedia("(max-width: 960px)").matches) box.scrollIntoView({ behavior: "smooth", block: "start" });
    box.querySelector<HTMLTextAreaElement>("textarea")?.focus({ preventScroll: true });
  }, [round]); // eslint-disable-line react-hooks/exhaustive-deps

  const fresh = () => load({ kind: "new" });
  const copyButton = (t: TemplateItem) => (
    <CopyTextButton
      text={asText(t)}
      label="Copy"
      className="a-btn a-btn-sm"
      tip="Copy to the clipboard and open it in the editor as a new template"
      onCopy={() => {
        peek.hide();
        setPinnedId(null);
        load({ kind: "copy", item: t });
      }}
    />
  );
  const editButton = (t: TemplateItem) => (
    <button
      type="button"
      className="a-btn a-btn-sm a-btn-ghost"
      onClick={() => {
        peek.hide();
        setPinnedId(null);
        load({ kind: "edit", item: t });
      }}
    >
      Edit
    </button>
  );
  const initial = live.kind === "new" ? undefined : { name: live.kind === "copy" ? `${live.item.name} (copy)` : live.item.name, type: live.item.type, subject: live.item.subject, body: live.item.body };
  // Saved templates grouped by type, in sequence order; A to Z inside each group (the server sorts by name).
  const groups = [...TEMPLATE_TYPES.map((t) => t.key as string), ...new Set(items.map((t) => t.type).filter((k) => templateTypeOrder(k) === TEMPLATE_TYPES.length))]
    .map((key) => ({ key, items: items.filter((t) => t.type === key) }))
    .filter((g) => g.items.length > 0);
  const title = live.kind === "edit" ? `Edit “${live.item.name}”` : live.kind === "copy" ? `Copy of “${live.item.name}”` : "New template";
  const selected = live.kind === "new" ? null : live.item.id;

  return (
    <div className="tpl-split">
      <section className="card tpl-editor" aria-label={title} ref={editorRef}>
        <CardHead title={title} aside={live.kind === "new" ? "Nothing is sent from here" : undefined} />
        <div className="tpl-pad">
          {live.kind === "copy" && <p className="small muted">Copied to your clipboard too. Saving makes a new template of your own; the original stays as it is.</p>}
          <p className="small muted">Use merge fields where the lead&apos;s details go: {MERGE_FIELDS.map((f) => `{{${f.key}}}`).join(", ")}.</p>
          <TemplateEditor
            key={`${live.kind}-${selected ?? ""}-${round}`}
            id={live.kind === "edit" ? live.item.id : ""}
            initial={initial}
            onSaved={fresh}
            onCancel={live.kind === "new" ? undefined : fresh}
          />
        </div>
      </section>

      <aside className="card tpl-saved" aria-label="Saved templates">
        <CardHead title="Saved templates" aside={`${items.length}`} />
        {items.length === 0 ? (
          <Empty title="No templates yet" small>
            Save the email you write most often, with {"{{first_name}}"} and {"{{company}}"} where they go.
          </Empty>
        ) : (
          <div className="tpl-scroll" onScroll={peek.hide}>
            {groups.map((g) => (
              <section className="tpl-group" key={g.key} aria-label={templateTypeLabel(g.key)}>
                <h3 className="tpl-group-head">
                  <TypeTag type={g.key} />
                  <span className="tpl-group-n">{g.items.length}</span>
                </h3>
                <ul className="tpl-cards">
                {g.items.map((t) => (
                  <li
                    key={t.id}
                    className={`tpl-card${t.id === selected ? " tpl-on" : ""}`}
                    aria-current={t.id === selected ? "true" : undefined}
                    onMouseEnter={(e) => peek.show(t, e.currentTarget)}
                    onMouseLeave={peek.hide}
                    onFocus={(e) => peek.show(t, e.currentTarget)}
                    onBlur={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) peek.hide();
                    }}
                  >
                    <div className="tpl-card-head">
                      <strong title={t.name}>{t.name}</strong>
                      {t.mine && <span className="pill pill-blue">Yours</span>}
                    </div>
                    <p className="tpl-card-sub">{t.subject || t.body.split("\n").find((l) => l.trim()) || "No text"}</p>
                    <div className="tpl-card-acts">
                      {copyButton(t)}
                      <button
                        type="button"
                        className="a-btn a-btn-sm a-btn-ghost"
                        aria-haspopup="dialog"
                        onClick={() => {
                          peek.hide();
                          setPinnedId(t.id);
                        }}
                      >
                        Preview
                      </button>
                      {t.mine && (
                        <>
                          {editButton(t)}
                          <form action={deleteTemplate.bind(null, t.id)}>
                            <ConfirmButton label="Delete" confirmLabel="Sure?" pendingText="Deleting…" className="a-btn a-btn-sm a-btn-ghost tpl-del" />
                          </form>
                        </>
                      )}
                    </div>
                  </li>
                ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </aside>
      {!pinned && peek.view}
      {pinned && (
        <PreviewDialog key={pinned.id} item={pinned} onClose={() => setPinnedId(null)} actions={<>{copyButton(pinned)}{pinned.mine && editButton(pinned)}</>} />
      )}
    </div>
  );
}
