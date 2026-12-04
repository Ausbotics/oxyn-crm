/** What a formatting button does to the selection: wrap it, or mark the start of each selected line. */
export type Format =
  | { kind: "wrap"; before: string; after: string; empty: string }
  | { kind: "line"; mark: (n: number) => string; test: RegExp };

/**
 * Applies a format to the text box's selection and returns the new text and selection.
 * Wrapping twice unwraps; marking lines that already carry the mark removes it.
 */
export function applyFormat(text: string, start: number, end: number, f: Format): { text: string; start: number; end: number } {
  if (f.kind === "wrap") {
    const sel = text.slice(start, end);
    const outside = text.slice(start - f.before.length, start) === f.before && text.slice(end, end + f.after.length) === f.after;
    if (sel && outside) {
      return { text: text.slice(0, start - f.before.length) + sel + text.slice(end + f.after.length), start: start - f.before.length, end: end - f.before.length };
    }
    const inner = sel || f.empty;
    const next = text.slice(0, start) + f.before + inner + f.after + text.slice(end);
    // A new link selects the "https://" so the address can be typed straight over it.
    if (f.after.startsWith("](") && sel) {
      const urlAt = start + f.before.length + inner.length + 2;
      return { text: next, start: urlAt, end: urlAt + "https://".length };
    }
    return { text: next, start: start + f.before.length, end: start + f.before.length + inner.length };
  }
  const lineStart = text.lastIndexOf("\n", start - 1) + 1;
  const lineEnd = text.indexOf("\n", end) === -1 ? text.length : text.indexOf("\n", end);
  const lines = text.slice(lineStart, lineEnd).split("\n");
  const all = lines.every((l) => !l.trim() || f.test.test(l));
  const changed = lines.map((l, i) => (all ? l.replace(f.test, "") : f.mark(i + 1) + l.replace(/^(#{1,3}\s+|\s*[-*]\s+|\s*\d+\.\s+|>\s?)/, ""))).join("\n");
  return { text: text.slice(0, lineStart) + changed + text.slice(lineEnd), start: lineStart, end: lineStart + changed.length };
}
