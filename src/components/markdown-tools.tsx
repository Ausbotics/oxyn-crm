import type { ReactNode } from "react";
import type { Format } from "./markdown-format";

export type Tool = { id: string; label: string; keys?: string; format: Format; icon: ReactNode };

const svg = (d: ReactNode) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
);

const TOOLS: Tool[][] = [
  [
    { id: "bold", label: "Bold", keys: "b", format: { kind: "wrap", before: "**", after: "**", empty: "bold text" }, icon: svg(<path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" />) },
    { id: "italic", label: "Italic", keys: "i", format: { kind: "wrap", before: "_", after: "_", empty: "italic text" }, icon: svg(<path d="M10 5h8M6 19h8M14 5l-4 14" />) },
    { id: "heading", label: "Heading", format: { kind: "line", mark: () => "### ", test: /^#{1,3}\s+/ }, icon: svg(<path d="M6 5v14M18 5v14M6 12h12" />) },
  ],
  [
    { id: "bullets", label: "Bulleted list", format: { kind: "line", mark: () => "- ", test: /^\s*[-*]\s+/ }, icon: svg(<><path d="M10 6h10M10 12h10M10 18h10" /><circle cx="5" cy="6" r="1" fill="currentColor" /><circle cx="5" cy="12" r="1" fill="currentColor" /><circle cx="5" cy="18" r="1" fill="currentColor" /></>) },
    { id: "numbers", label: "Numbered list", format: { kind: "line", mark: (n) => `${n}. `, test: /^\s*\d+\.\s+/ }, icon: svg(<><path d="M10 6h10M10 12h10M10 18h10" /><path d="M4 4.5l1.5-1V8M4 8h3M4 14.5a1.5 1.5 0 0 1 3 0c0 1.2-3 2-3 3.5h3" /></>) },
    { id: "quote", label: "Quote", format: { kind: "line", mark: () => "> ", test: /^>\s?/ }, icon: svg(<path d="M5 6v12M10 8h9M10 12h9M10 16h6" />) },
  ],
  [
    { id: "link", label: "Link", keys: "k", format: { kind: "wrap", before: "[", after: "](https://)", empty: "link text" }, icon: svg(<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />) },
    { id: "code", label: "Code", format: { kind: "wrap", before: "`", after: "`", empty: "code" }, icon: svg(<path d="M9 7l-5 5 5 5M15 7l5 5-5 5" />) },
  ],
];

export const ALL_TOOLS = TOOLS.flat();

/** The toolbar buttons, grouped. */
export function MarkdownToolbar({ label, controls, onFormat }: { label: string; controls: string; onFormat: (f: Format) => void }) {
  return (
    <div className="md-tools" role="toolbar" aria-label={`Format ${label.toLowerCase()}`} aria-controls={controls}>
      {TOOLS.map((group, g) => (
        <div className="md-tool-group" key={g}>
          {group.map((t) => {
            const tip = t.keys ? `${t.label} (Ctrl or ⌘ ${t.keys.toUpperCase()})` : t.label;
            return (
              <button
                key={t.id}
                type="button"
                className="md-tool"
                aria-label={tip}
                title={tip}
                // Keep the selection in the text box while clicking a button.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onFormat(t.format)}
              >
                {t.icon}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
