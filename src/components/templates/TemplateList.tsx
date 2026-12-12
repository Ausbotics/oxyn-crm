"use client";

import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { deleteTemplate } from "@/app/template-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import { CopyTextButton } from "@/components/Copy";
import { Empty } from "@/components/ui";
import { MAX_TEMPLATES, MERGE_FIELDS, fieldsIn } from "@/lib/templates";
import { MergeText } from "./MergeText";
import { TemplateEditor } from "./TemplateEditor";

export type TemplateItem = { id: string; name: string; subject: string; body: string; mine: boolean; canChange: boolean };

type Who = "all" | "mine" | "team";
type Mode = { kind: "view" } | { kind: "new" } | { kind: "edit"; id: string };

const NARROW = "(max-width: 860px)";
const LABEL = new Map<string, string>(MERGE_FIELDS.map((f) => [f.key, f.label]));

const norm = (s: string) => s.toLocaleLowerCase();
/** One line of plain text for the list: drops merge braces and squashes whitespace. */
const oneLine = (s: string) => s.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (_, k: string) => `[${LABEL.get(k.toLowerCase()) ?? k}]`).replace(/\s+/g, " ").trim();

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" focusable="false">
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4-4" />
    </svg>
  );
}

export function TemplateList({ items }: { items: TemplateItem[] }) {
  const [query, setQuery] = useState("");
  const q = norm(useDeferredValue(query).trim());
  const [who, setWho] = useState<Who>("all");
  const [picked, setPicked] = useState<string | null>(items[0]?.id ?? null);
  const [mode, setMode] = useState<Mode>({ kind: "view" });
  // On narrow screens only one side shows at a time.
  const [view, setView] = useState<"list" | "pane">("list");

  const paneHead = useRef<HTMLHeadingElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const uid = useId();

  const hasMine = items.some((t) => t.mine);
  const hasTeam = items.some((t) => !t.mine);
  const full = items.length >= MAX_TEMPLATES;

  const shown = useMemo(
    () =>
      items.filter((t) => {
        if (who === "mine" && !t.mine) return false;
        if (who === "team" && t.mine) return false;
        return !q || norm(`${t.name}\n${t.subject}\n${t.body}`).includes(q);
      }),
    [items, who, q],
  );

  const current = shown.find((t) => t.id === picked) ?? shown[0] ?? null;

  // A deleted or filtered-out template drops back to the first one shown.
  useEffect(() => {
    if (mode.kind === "edit" && !items.some((t) => t.id === mode.id)) setMode({ kind: "view" });
  }, [items, mode]);

  const narrow = () => typeof window !== "undefined" && window.matchMedia(NARROW).matches;

  function showPane(focusHead = true) {
    if (!narrow()) return;
    setView("pane");
    if (focusHead) requestAnimationFrame(() => paneHead.current?.focus());
  }

  function backToList() {
    setView("list");
    setMode({ kind: "view" });
    requestAnimationFrame(() => listRef.current?.querySelector<HTMLButtonElement>('[aria-current="true"]')?.focus());
  }

  function pick(id: string) {
    setPicked(id);
    setMode({ kind: "view" });
    showPane();
  }

  function startNew() {
    setMode({ kind: "new" });
    showPane(false); // the editor focuses its Name field
  }

  function onListKey(e: KeyboardEvent<HTMLUListElement>) {
    const btns = [...(listRef.current?.querySelectorAll<HTMLButtonElement>("button.tmpl-row") ?? [])];
    const i = btns.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === "ArrowDown" ? i + 1 : e.key === "ArrowUp" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? btns.length - 1 : null;
    if (next === null || !btns.length) return;
    e.preventDefault();
    const b = btns[Math.max(0, Math.min(btns.length - 1, next))];
    b.focus();
    if (!narrow()) b.click();
  }

  if (items.length === 0 && mode.kind === "new") {
    return (
      <section className="card" aria-labelledby={`${uid}-first`}>
        <div className="tmpl-pane-head">
          <h2 id={`${uid}-first`}>Your first template</h2>
        </div>
        <div className="tmpl-pane-body">
          <TemplateEditor key="first" onDone={() => setMode({ kind: "view" })} onCancel={() => setMode({ kind: "view" })} />
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    return (
      <section className="card" aria-label="Templates">
        <Empty
          title="No templates yet"
          action={
            <button type="button" className="a-btn a-btn-sm" onClick={() => setMode({ kind: "new" })}>
              Write your first template
            </button>
          }
        >
          Save the email you write most often, with {"{{first_name}}"} and {"{{company}}"} where they go. Pick it when you log an email and the lead&apos;s
          details fill in.
        </Empty>
      </section>
    );
  }

  const filterBtns: { key: Who; label: string }[] = [
    { key: "all", label: "All" },
    { key: "mine", label: "Yours" },
    { key: "team", label: "Team" },
  ];

  return (
    <div className="tmpl-work" data-view={view}>
      <section className="card tmpl-side" aria-labelledby={`${uid}-list`}>
        <div className="tmpl-side-head">
          <div className="tmpl-side-title">
            <h2 id={`${uid}-list`}>Saved templates</h2>
            <span className="tmpl-total">
              {items.length}
              {items.length >= MAX_TEMPLATES * 0.8 ? ` of ${MAX_TEMPLATES}` : ""}
            </span>
          </div>
          <button
            type="button"
            className="a-btn a-btn-sm"
            onClick={startNew}
            disabled={full}
            aria-pressed={mode.kind === "new"}
            data-tip={full ? `You can keep up to ${MAX_TEMPLATES} templates. Delete one to add another.` : undefined}
          >
            New template
          </button>
        </div>

        <div className="tmpl-tools">
          <div className="a-search tmpl-search" role="search">
            <SearchIcon />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && query) {
                  e.preventDefault();
                  setQuery("");
                }
              }}
              placeholder="Search templates"
              aria-label="Search templates by name, subject or text"
              aria-controls={`${uid}-rows`}
            />
          </div>
          {hasMine && hasTeam && (
            <div className="segmented tmpl-who" role="group" aria-label="Show templates by">
              {filterBtns.map((b) => (
                <button key={b.key} type="button" aria-pressed={who === b.key} onClick={() => setWho(b.key)}>
                  {b.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <p className="sr-only" role="status" aria-live="polite">
          {q || who !== "all" ? `${shown.length} ${shown.length === 1 ? "template" : "templates"} shown` : ""}
        </p>

        {shown.length === 0 ? (
          <div className="tmpl-none">
            <p>No templates match{query.trim() ? <> &ldquo;{query.trim()}&rdquo;</> : " this filter"}.</p>
            <button
              type="button"
              className="a-btn a-btn-sm a-btn-ghost"
              onClick={() => {
                setQuery("");
                setWho("all");
                searchRef.current?.focus();
              }}
            >
              Clear search
            </button>
          </div>
        ) : (
          <ul id={`${uid}-rows`} ref={listRef} className="tmpl-rows" onKeyDown={onListKey} aria-label="Templates">
            {shown.map((t) => {
              const on = mode.kind !== "new" && current?.id === t.id;
              const line = oneLine(t.subject || t.body);
              const rest = t.subject ? oneLine(t.body) : "";
              return (
                <li key={t.id}>
                  <button type="button" className="tmpl-row" aria-current={on ? "true" : undefined} onClick={() => pick(t.id)}>
                    <span className="tmpl-row-top">
                      <span className="tmpl-row-name">{t.name}</span>
                      {t.mine && <span className="pill tmpl-pill">Yours</span>}
                    </span>
                    {line && <span className="tmpl-row-line">{line}</span>}
                    {rest && <span className="tmpl-row-rest">{rest}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="card tmpl-pane" aria-labelledby={`${uid}-pane`}>
        <button type="button" className="tmpl-back btn btn-sm btn-quiet" onClick={backToList}>
          <span aria-hidden="true">←</span> All templates
        </button>
        {mode.kind === "new" ? (
          <>
            <div className="tmpl-pane-head">
              <h2 id={`${uid}-pane`} ref={paneHead} tabIndex={-1}>
                New template
              </h2>
            </div>
            <div className="tmpl-pane-body">
              <TemplateEditor
                key="new"
                onDone={() => {
                  setMode({ kind: "view" });
                  setView("list");
                }}
                onCancel={() => (narrow() ? backToList() : setMode({ kind: "view" }))}
              />
            </div>
          </>
        ) : !current ? (
          <div className="tmpl-pane-empty">
            <h2 id={`${uid}-pane`} ref={paneHead} tabIndex={-1} className="sr-only">
              Template
            </h2>
            <p className="muted small">Nothing to show. Clear the search to see your templates.</p>
          </div>
        ) : mode.kind === "edit" && mode.id === current.id ? (
          <>
            <div className="tmpl-pane-head">
              <h2 id={`${uid}-pane`} ref={paneHead} tabIndex={-1}>
                Edit &ldquo;{current.name}&rdquo;
              </h2>
            </div>
            <div className="tmpl-pane-body">
              <TemplateEditor key={current.id} id={current.id} initial={current} onDone={() => setMode({ kind: "view" })} onCancel={() => setMode({ kind: "view" })} />
            </div>
          </>
        ) : (
          <Preview t={current} headId={`${uid}-pane`} headRef={paneHead} onEdit={() => setMode({ kind: "edit", id: current.id })} />
        )}
      </section>
    </div>
  );
}

function Preview({
  t,
  headId,
  headRef,
  onEdit,
}: {
  t: TemplateItem;
  headId: string;
  headRef: RefObject<HTMLHeadingElement | null>;
  onEdit: () => void;
}) {
  const used = fieldsIn(`${t.subject}\n${t.body}`);
  return (
    <>
      <div className="tmpl-pane-head">
        <div className="tmpl-pane-title">
          <h2 id={headId} ref={headRef} tabIndex={-1}>
            {t.name}
          </h2>
          <span className="small muted">{t.mine ? "Yours, shared with your team" : "Shared by a teammate"}</span>
        </div>
        <div className="tmpl-pane-actions">
          <CopyTextButton text={[t.subject, t.body].filter(Boolean).join("\n\n")} label="Copy" />
          {t.canChange && (
            <>
              <button type="button" className="btn btn-sm" onClick={onEdit}>
                Edit
              </button>
              <form action={deleteTemplate.bind(null, t.id)}>
                <ConfirmButton label="Delete" confirmLabel="Click again to delete" pendingText="Deleting…" className="btn btn-sm btn-danger" />
              </form>
            </>
          )}
        </div>
      </div>
      <div className="tmpl-pane-body">
        <article className="tmpl-mail" aria-label={`${t.name} email`}>
          <div className="tmpl-mail-subject">
            <span className="tmpl-mail-k">Subject</span>
            <span className="tmpl-mail-v">{t.subject ? <MergeText text={t.subject} /> : <span className="faint">No subject</span>}</span>
          </div>
          <div className="tmpl-mail-body">{t.body ? <MergeText text={t.body} /> : <span className="faint">No text</span>}</div>
        </article>
        {used.length > 0 ? (
          <p className="tmpl-used">
            <span className="tmpl-used-k">Fills in</span> {used.map((k) => LABEL.get(k)).join(", ")}
          </p>
        ) : (
          <p className="tmpl-used faint">No merge fields. Every lead gets the same words.</p>
        )}
      </div>
    </>
  );
}
