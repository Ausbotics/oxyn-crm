import { normaliseUrl } from "./format";

const COMMON_ENDINGS =
  "com|in|co|io|org|net|app|dev|ai|me|info|biz|uk|us|ca|au|de|fr|sg|ae";
const LINK = new RegExp(
  `\\[[^\\]]*\\]\\(([^)\\s]+)\\)|(https?:\\/\\/[^\\s<>()\\]]+)|(?<![@\\w./-])((?:www\\.)?[a-z0-9-]+(?:\\.[a-z0-9-]+)*\\.(?:${COMMON_ENDINGS})(?![a-z0-9-])(?:\\/[^\\s<>()\\]]*)?)`,
  "gi",
);

export const MAX_NOTES = 10_000;
export const MAX_LINKS = 20;

export function subjectOf(notes: string): string {
  const first = notes.split(/\r?\n/).find((l) => l.trim()) ?? "";
  return first
    .replace(/^\s*(#{1,6}|[-*>]|\d+\.)\s+/, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]/g, "")
    .trim()
    .slice(0, 120);
}

export function linksIn(notes: string): string[] {
  const found: string[] = [];
  for (const m of notes.matchAll(LINK)) {
    const raw = (m[1] ?? m[2] ?? m[3] ?? "").replace(/[.,;:!?'"]+$/, "");
    const url = normaliseUrl(raw);
    if (url && !found.includes(url)) found.push(url);
    if (found.length >= MAX_LINKS) break;
  }
  return found;
}
