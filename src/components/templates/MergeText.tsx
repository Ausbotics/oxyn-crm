import { Fragment, type ReactNode } from "react";
import { MERGE_FIELDS } from "@/lib/templates";

const TOKEN = /\{\{\s*([a-z_]+)\s*\}\}/gi;
const BY_KEY = new Map<string, (typeof MERGE_FIELDS)[number]>(MERGE_FIELDS.map((f) => [f.key, f]));

/**
 * Shows template text with each {{merge_field}} drawn as a chip. With `sample`,
 * a chip shows the example value instead, so the text reads like a real email.
 * Unknown fields get a warning chip: they are sent exactly as typed.
 */
export function MergeText({ text, sample = false }: { text: string; sample?: boolean }) {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    if (at > last) out.push(<Fragment key={n++}>{text.slice(last, at)}</Fragment>);
    const field = BY_KEY.get(m[1].toLowerCase());
    if (!field) {
      out.push(
        <span key={n++} className="tmpl-chip tmpl-chip-bad" title="Not a merge field. It is sent exactly as typed.">
          {m[0]}
          <span className="sr-only"> (not a merge field)</span>
        </span>,
      );
    } else if (sample) {
      out.push(
        <mark key={n++} className="tmpl-sample" title={field.label}>
          {field.example}
        </mark>,
      );
    } else {
      out.push(
        <span key={n++} className="tmpl-chip">
          <span className="sr-only">merge field: </span>
          {field.label}
        </span>,
      );
    }
    last = at + m[0].length;
  }
  if (last < text.length) out.push(<Fragment key={n++}>{text.slice(last)}</Fragment>);
  return <>{out}</>;
}
