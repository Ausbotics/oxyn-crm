"use client";

import { useId, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Markdown } from "./Markdown";
import { applyFormat, type Format } from "./markdown-format";
import { ALL_TOOLS, MarkdownToolbar } from "./markdown-tools";

type Tab = "write" | "preview";
const TABS: Tab[] = ["write", "preview"];

/** A roomy text box with Write and Preview tabs. What you type is plain markdown. */
export function MarkdownTextarea({
  label,
  hideLabel = false,
  name,
  value,
  onChange,
  rows = 10,
  placeholder,
  hint,
  error,
  required = false,
  maxLength,
}: {
  label: string;
  /** Keep the label for screen readers only (use when a heading right above already says it). */
  hideLabel?: boolean;
  name: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  maxLength?: number;
}) {
  const id = useId();
  const [tab, setTab] = useState<Tab>("write");
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({});
  const box = useRef<HTMLTextAreaElement | null>(null);
  // Set when a formatting button was pressed but the marks would not fit in the character limit.
  const [full, setFull] = useState(false);

  function format(f: Format) {
    const el = box.current;
    if (!el) return;
    const r = applyFormat(value, el.selectionStart, el.selectionEnd, f);
    if (maxLength && r.text.length > maxLength) {
      setFull(true); // say why nothing happened
      return;
    }
    setFull(false);
    onChange(r.text);
    // Put the cursor back on the changed text once React has written the new value.
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(r.start, r.end);
    });
  }

  // Ctrl or Cmd with B, I or K, as in most writing apps.
  function onBoxKey(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
    const tool = ALL_TOOLS.find((t) => t.keys === e.key.toLowerCase());
    if (!tool) return;
    e.preventDefault();
    format(tool.format);
  }
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;

  // Arrow keys, Home and End move between the two tabs, as people expect from tabs.
  function onTabKey(e: KeyboardEvent<HTMLButtonElement>) {
    let next: Tab | undefined;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") next = tab === "write" ? "preview" : "write";
    else if (e.key === "Home") next = "write";
    else if (e.key === "End") next = "preview";
    if (!next) return;
    e.preventDefault();
    setTab(next);
    tabRefs.current[next]?.focus();
  }

  return (
    <div className="field md-field" style={{ "--rows": rows } as CSSProperties}>
      <div className="md-top">
        <label htmlFor={id} className={hideLabel ? "sr-only" : undefined}>
          {label}
          {required && <span className="req" aria-hidden="true"> *</span>}
        </label>
        <div className="segmented md-tabs" role="tablist" aria-label={`${label}: write or preview`}>
          {TABS.map((t) => (
            <button
              key={t}
              ref={(el) => {
                tabRefs.current[t] = el;
              }}
              type="button"
              role="tab"
              id={`${id}-tab-${t}`}
              aria-selected={tab === t}
              aria-controls={`${id}-panel-${t}`}
              tabIndex={tab === t ? 0 : -1}
              onClick={() => setTab(t)}
              onKeyDown={onTabKey}
            >
              {t === "write" ? "Write" : "Preview"}
            </button>
          ))}
        </div>
      </div>
      {/* The text box stays in the page while previewing, so its value is always sent with the form. */}
      <div role="tabpanel" id={`${id}-panel-write`} aria-labelledby={`${id}-tab-write`} hidden={tab !== "write"} className="md-write">
        <MarkdownToolbar label={label} controls={id} onFormat={format} />
        <textarea
          ref={box}
          onKeyDown={onBoxKey}
          id={id}
          name={name}
          className="input md-input"
          rows={rows}
          value={value}
          maxLength={maxLength}
          placeholder={placeholder}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(e) => {
            setFull(false);
            onChange(e.target.value);
          }}
          onBlur={() => setFull(false)}
        />
      </div>
      <div
        role="tabpanel"
        id={`${id}-panel-preview`}
        aria-labelledby={`${id}-tab-preview`}
        className="md-preview"
        hidden={tab !== "preview"}
      >
        {tab === "preview" && (value.trim() ? <Markdown text={value} /> : <p className="faint">Nothing to preview yet.</p>)}
      </div>
      {hint && <span className="hint" id={`${id}-hint`}>{hint}</span>}
      {full && !!maxLength && <span className="hint" role="alert">No room left for that formatting: it would go over the {maxLength.toLocaleString("en-US")} character limit.</span>}
      {error && <span className="error" id={`${id}-error`} role="alert">{error}</span>}
    </div>
  );
}
