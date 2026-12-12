import { MAX_NOTES } from "./notes";

export const MAX_TEMPLATES = 100;
export const MAX_TEMPLATE_NAME = 80;
export const MAX_TEMPLATE_SUBJECT = 200;
export const MAX_TEMPLATE_BODY = MAX_NOTES - MAX_TEMPLATE_SUBJECT - 2;

export const MERGE_FIELDS = [
  { key: "first_name", label: "First name", example: "Priya" },
  { key: "name", label: "Full name", example: "Priya Shah" },
  { key: "company", label: "Company", example: "Acme" },
  { key: "title", label: "Job title", example: "Head of Sales" },
  { key: "city", label: "City", example: "Pune" },
  { key: "country", label: "Country", example: "India" },
  { key: "industry", label: "Industry", example: "Retail" },
  { key: "email", label: "Their email", example: "priya@acme.com" },
  { key: "my_name", label: "Your name", example: "Ravi Kumar" },
  { key: "my_first_name", label: "Your first name", example: "Ravi" },
] as const;
export type MergeField = (typeof MERGE_FIELDS)[number]["key"];

export type MergeValues = Partial<
  Record<
    Exclude<MergeField, "first_name" | "my_first_name">,
    string | null | undefined
  >
>;

const FIELD = /\{\{\s*([a-z_]+)\s*\}\}/gi;
const KNOWN = new Set<string>(MERGE_FIELDS.map((f) => f.key));

export function fieldsIn(text: string): MergeField[] {
  const seen = new Set<MergeField>();
  for (const m of text.matchAll(FIELD)) {
    const k = m[1].toLowerCase();
    if (KNOWN.has(k)) seen.add(k as MergeField);
  }
  return [...seen];
}

const first = (name: string | null | undefined) =>
  name?.trim().split(/\s+/)[0] ?? "";

export function fillTemplate(
  text: string,
  who: MergeValues,
  me: { name: string },
): { text: string; missing: MergeField[] } {
  const values: Record<MergeField, string> = {
    first_name: first(who.name),
    name: who.name?.trim() ?? "",
    company: who.company?.trim() ?? "",
    title: who.title?.trim() ?? "",
    city: who.city?.trim() ?? "",
    country: who.country?.trim() ?? "",
    industry: who.industry?.trim() ?? "",
    email: who.email?.trim() ?? "",
    my_name: me.name.trim(),
    my_first_name: first(me.name),
  };
  const missing = new Set<MergeField>();
  const out = text.replace(FIELD, (whole, raw: string) => {
    const key = raw.toLowerCase();
    if (!KNOWN.has(key)) return whole;
    const v = values[key as MergeField];
    if (v) return v;
    if (key === "first_name" || key === "name") return "there";
    missing.add(key as MergeField);
    return `[${MERGE_FIELDS.find((f) => f.key === key)!.label.toLowerCase()}]`;
  });
  return { text: out, missing: [...missing] };
}

export function asNotes(subject: string, body: string): string {
  const s = subject.trim();
  const b = body.trim();
  return s && b ? `${s}\n\n${b}` : s || b;
}

/** Where in a lead's sequence a template is meant to go, in order. */
export const TEMPLATE_TYPES = [
  { key: "initiate", label: "Initiate" },
  { key: "follow-up-1", label: "Follow-up 1" },
  { key: "follow-up-2", label: "Follow-up 2" },
  { key: "follow-up-3", label: "Follow-up 3" },
  { key: "close", label: "Close" },
] as const;
export type TemplateType = (typeof TEMPLATE_TYPES)[number]["key"];
export const DEFAULT_TEMPLATE_TYPE: TemplateType = "initiate";
export const isTemplateType = (v: unknown): v is TemplateType => TEMPLATE_TYPES.some((t) => t.key === v);
export const templateTypeLabel = (v: string) => TEMPLATE_TYPES.find((t) => t.key === v)?.label ?? v;
export const templateTypeOrder = (v: string) => {
  const i = TEMPLATE_TYPES.findIndex((t) => t.key === v);
  return i < 0 ? TEMPLATE_TYPES.length : i;
};

export type TemplateInput = { name: string; type: TemplateType; subject: string; body: string };
export type TemplateRecord = TemplateInput & {
  id: string;
  createdBy: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export function cleanTemplate(raw: {
  name?: unknown;
  type?: unknown;
  subject?: unknown;
  body?: unknown;
}): { ok: true; value: TemplateInput } | { ok: false; error: string } {
  const str = (v: unknown) =>
    typeof v === "string" ? v.replace(/\r\n/g, "\n") : "";
  const name = str(raw.name).trim();
  const subject = str(raw.subject).trim();
  const body = str(raw.body).trim();
  if (!name) return { ok: false, error: "Give the template a name." };
  const rawType = str(raw.type).trim();
  const type = rawType === "" ? DEFAULT_TEMPLATE_TYPE : rawType;
  if (!isTemplateType(type)) return { ok: false, error: "Choose a type: Initiate, Follow-up 1, 2 or 3, or Close." };
  if (name.length > MAX_TEMPLATE_NAME)
    return {
      ok: false,
      error: `Keep the name under ${MAX_TEMPLATE_NAME} characters.`,
    };
  if (!subject && !body)
    return { ok: false, error: "Write a subject or some text." };
  if (subject.includes("\n"))
    return { ok: false, error: "The subject is one line." };
  if (subject.length > MAX_TEMPLATE_SUBJECT)
    return {
      ok: false,
      error: `Keep the subject under ${MAX_TEMPLATE_SUBJECT} characters.`,
    };
  if (body.length > MAX_TEMPLATE_BODY)
    return {
      ok: false,
      error: `Keep the text under ${MAX_TEMPLATE_BODY.toLocaleString("en")} characters.`,
    };
  return { ok: true, value: { name, type, subject, body } };
}
