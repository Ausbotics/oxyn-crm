"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type Ref } from "react";

export type SelectOption = {
  value: string;
  label: string;
  /** A second, quieter line under the label. */
  hint?: string;
  disabled?: boolean;
};

type Props = {
  options: SelectOption[];
  /** Controlled value. Leave out and use defaultValue for an uncontrolled select. */
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Submitted with the surrounding form, through a hidden input. */
  name?: string;
  id?: string;
  /** Shown when nothing is picked (value ""). */
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  /** Adds a search box. Defaults to on when there are more than 12 options. */
  searchable?: boolean;
  searchPlaceholder?: string;
  size?: "md" | "sm";
  /** Extra classes for the trigger button. */
  className?: string;
  /** Replace the trigger's contents (the trigger then has no input styling, only `className`). */
  trigger?: (picked: SelectOption | undefined) => ReactNode;
  /** The popup's minimum width in px; by default it matches the trigger. */
  menuMinWidth?: number;
  title?: string;
  ref?: Ref<HTMLButtonElement>;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
};

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");

/**
 * A select that looks like the rest of the app. Follows the ARIA combobox pattern ("select-only" when there is
 * no search box): the trigger keeps focus and points at the active option, so screen readers and keyboards work
 * like a native select. Arrow keys, Home/End, Page Up/Down, type-to-jump, Enter/Space, Escape and Tab all work.
 * The popup is drawn in the top layer (popover API), so it shows above modals and is never clipped by overflow.
 */
export function Select({
  options,
  value,
  defaultValue = "",
  onChange,
  name,
  id,
  placeholder = "Choose…",
  disabled,
  invalid,
  searchable,
  searchPlaceholder = "Search…",
  size = "md",
  className,
  trigger,
  menuMinWidth,
  title,
  ref,
  ...aria
}: Props) {
  const auto = useId();
  const baseId = id ?? `sel-${auto}`;
  const listId = `${baseId}-list`;
  const optId = (i: number) => `${baseId}-opt-${i}`;

  const [inner, setInner] = useState(defaultValue);
  const current = value ?? inner;
  const picked = options.find((o) => o.value === current);

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [query, setQuery] = useState("");
  const withSearch = searchable ?? options.length > 12;

  const button = useRef<HTMLButtonElement | null>(null);
  const pop = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const typed = useRef({ text: "", at: 0 });

  const shown = useMemo(() => {
    const q = fold(query.trim());
    return q ? options.filter((o) => fold(`${o.label} ${o.hint ?? ""}`).includes(q)) : options;
  }, [options, query]);

  const setButton = useCallback(
    (el: HTMLButtonElement | null) => {
      button.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) (ref as { current: HTMLButtonElement | null }).current = el;
    },
    [ref],
  );

  const enabledFrom = (from: number, step: 1 | -1, items = shown) => {
    for (let i = from; i >= 0 && i < items.length; i += step) if (!items[i].disabled) return i;
    return -1;
  };

  function openMenu(at?: "first" | "last") {
    if (disabled) return;
    setQuery("");
    const idx = options.findIndex((o) => o.value === current);
    setActive(at === "first" ? enabledFrom(0, 1, options) : at === "last" ? enabledFrom(options.length - 1, -1, options) : idx >= 0 ? idx : enabledFrom(0, 1, options));
    setOpen(true);
  }

  function close(refocus = true) {
    setOpen(false);
    if (refocus) button.current?.focus({ preventScroll: true });
  }

  function choose(o: SelectOption | undefined) {
    if (!o || o.disabled) return;
    // Write the hidden input now, so a form submitted from onChange (e.g. requestSubmit) sends the new value.
    if (hidden.current) hidden.current.value = o.value;
    if (value === undefined) setInner(o.value);
    close();
    if (o.value !== current) onChange?.(o.value);
  }

  // Show/hide the popup in the top layer and place it under (or above) the trigger.
  useLayoutEffect(() => {
    const el = pop.current;
    if (!el) return;
    if (!open) {
      if (el.matches(":popover-open")) el.hidePopover();
      return;
    }
    if (!el.matches(":popover-open")) el.showPopover();
    const place = () => {
      const b = button.current?.getBoundingClientRect();
      if (!b) return;
      const gap = 6;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const width = Math.min(Math.max(b.width, menuMinWidth ?? 0, 180), vw - 16);
      const below = vh - b.bottom - gap - 8;
      const above = b.top - gap - 8;
      const want = Math.min(el.scrollHeight, 340);
      const up = below < Math.min(want, 220) && above > below;
      const room = Math.max(120, up ? above : below);
      el.style.width = `${width}px`;
      el.style.maxHeight = `${Math.min(room, 340)}px`;
      el.style.left = `${Math.min(Math.max(8, b.left), vw - width - 8)}px`;
      el.style.top = up ? "" : `${b.bottom + gap}px`;
      el.style.bottom = up ? `${vh - b.top + gap}px` : "";
      el.dataset.side = up ? "top" : "bottom";
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    if (withSearch) search.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open, withSearch, menuMinWidth, shown.length]);

  // Close on a press outside.
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      const t = e.target as Node;
      if (pop.current?.contains(t) || button.current?.contains(t)) return;
      close(false);
    };
    document.addEventListener("pointerdown", down, true);
    return () => document.removeEventListener("pointerdown", down, true);
  }, [open]);

  // Keep the active option in view.
  useEffect(() => {
    if (open && active >= 0) document.getElementById(optId(active))?.scrollIntoView({ block: "nearest" });
  }, [open, active]); // eslint-disable-line react-hooks/exhaustive-deps

  // When the search narrows the list, start from the first match.
  useEffect(() => {
    if (open) setActive(enabledFrom(0, 1));
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  function typeAhead(ch: string) {
    const now = Date.now();
    const t = typed.current;
    t.text = now - t.at > 600 ? ch : t.text + ch;
    t.at = now;
    const q = fold(t.text);
    const start = open ? active + (t.text.length === 1 ? 1 : 0) : options.findIndex((o) => o.value === current) + 1;
    const order = [...options.keys()].map((k) => (k + Math.max(0, start)) % options.length);
    const hit = order.find((i) => !options[i].disabled && fold(options[i].label).startsWith(q));
    if (hit === undefined) return;
    if (open) setActive(hit);
    else choose(options[hit]);
  }

  function onKey(e: React.KeyboardEvent) {
    const items = shown;
    const page = 8;
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openMenu(e.key === "ArrowUp" ? "last" : undefined);
      } else if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        openMenu(e.key === "Home" ? "first" : "last");
      } else if (e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) {
        typeAhead(e.key);
      }
      return;
    }
    switch (e.key) {
      case "ArrowDown": {
        e.preventDefault();
        if (e.altKey) return;
        const n = enabledFrom(active + 1, 1);
        if (n >= 0) setActive(n);
        return;
      }
      case "ArrowUp": {
        e.preventDefault();
        if (e.altKey) return choose(items[active]);
        const n = enabledFrom(active - 1, -1);
        if (n >= 0) setActive(n);
        return;
      }
      case "PageDown":
        e.preventDefault();
        setActive(enabledFrom(Math.min(items.length - 1, active + page), -1));
        return;
      case "PageUp":
        e.preventDefault();
        setActive(enabledFrom(Math.max(0, active - page), 1));
        return;
      case "Home":
        if (withSearch) return;
        e.preventDefault();
        setActive(enabledFrom(0, 1));
        return;
      case "End":
        if (withSearch) return;
        e.preventDefault();
        setActive(enabledFrom(items.length - 1, -1));
        return;
      case "Enter":
        e.preventDefault();
        choose(items[active]);
        return;
      case " ":
        if (withSearch) return;
        e.preventDefault();
        choose(items[active]);
        return;
      case "Escape":
        e.preventDefault();
        e.stopPropagation(); // don't close the modal this select sits in
        close();
        return;
      case "Tab":
        close(false);
        return;
      default:
        if (!withSearch && e.key.length === 1 && !e.metaKey && !e.ctrlKey && !e.altKey) typeAhead(e.key);
    }
  }

  const activeId = open && active >= 0 && shown[active] ? optId(active) : undefined;
  const label = picked?.label;

  return (
    <>
      <button
        ref={setButton}
        id={baseId}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={withSearch ? undefined : activeId}
        aria-invalid={invalid || undefined}
        aria-label={aria["aria-label"]}
        aria-labelledby={aria["aria-labelledby"]}
        aria-describedby={aria["aria-describedby"]}
        disabled={disabled}
        title={title}
        className={trigger ? className : `input sel sel-${size}${className ? ` ${className}` : ""}`}
        data-open={open || undefined}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={onKey}
      >
        {trigger ? (
          trigger(picked)
        ) : (
          <>
            <span className={`sel-value${label ? "" : " sel-placeholder"}`}>{label ?? placeholder}</span>
            <svg className="sel-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m7 10 5 5 5-5" />
            </svg>
          </>
        )}
      </button>
      {name !== undefined && <input ref={hidden} type="hidden" name={name} value={current} readOnly />}
      <div ref={pop} popover="manual" className={`sel-pop sel-pop-${size}`} onKeyDown={withSearch ? onKey : undefined}>
        {withSearch && (
          <div className="sel-search">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input
              ref={search}
              type="text"
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              aria-autocomplete="list"
              aria-activedescendant={activeId}
              aria-label={searchPlaceholder}
              placeholder={searchPlaceholder}
              autoComplete="off"
              spellCheck={false}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        )}
        <ul ref={list} id={listId} role="listbox" className="sel-list" aria-label={aria["aria-label"]} aria-labelledby={aria["aria-labelledby"] ?? (aria["aria-label"] ? undefined : baseId)} tabIndex={-1}>
          {shown.map((o, i) => {
            const isPicked = o.value === current;
            return (
              <li
                key={o.value}
                id={optId(i)}
                role="option"
                aria-selected={isPicked}
                aria-disabled={o.disabled || undefined}
                className={`sel-opt${i === active ? " is-active" : ""}`}
                onPointerMove={() => i !== active && !o.disabled && setActive(i)}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => choose(o)}
              >
                <span className="sel-opt-text">
                  <span className="sel-opt-label">{o.label || placeholder}</span>
                  {o.hint && <span className="sel-opt-hint">{o.hint}</span>}
                </span>
                <svg className="sel-check" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
              </li>
            );
          })}
          {shown.length === 0 && (
            <li className="sel-empty" role="presentation">
              Nothing matches &ldquo;{query.trim()}&rdquo;
            </li>
          )}
        </ul>
      </div>
    </>
  );
}
