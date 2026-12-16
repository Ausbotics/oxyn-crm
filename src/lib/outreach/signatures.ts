/**
 * Email signatures, one per sender, hardcoded on purpose: the rulebook (§14) says each sender has their own,
 * used exactly as given and never invented. Add a person here before they send outreach or email drafts.
 *
 * Until someone is listed, they get a PLACEHOLDER signature: their account name and a title picked from
 * PLACEHOLDER_TITLES by their email (so it is the same every time). Placeholders are marked `placeholder: true`
 * wherever the signature is handed out. Set USE_PLACEHOLDERS to false once the real list is filled in.
 *
 * The block is always:
 *   {first name}
 *   {full name}, {title}, Oxyn
 * check.ts tests for exactly that shape, so keep extra lines (phone, links) out of it.
 */

export type Signature = {
  /** The sender's OxynCRM login email, lower case. This is the lookup key. */
  email: string;
  firstName: string;
  fullName: string;
  title: string;
  /** True when this is a stand-in, not a signature the sender gave. */
  placeholder?: boolean;
};

export const SIGNATURE_COMPANY = "Oxyn";

const SIGNATURES: Signature[] = [
  // { email: "name@example.com", firstName: "Ashish", fullName: "Ashish Kumar", title: "Co-founder" },
];

/** Temporary: give everyone not in SIGNATURES a placeholder signature. */
const USE_PLACEHOLDERS = true;
const PLACEHOLDER_TITLES = ["Partnerships Lead", "Client Director", "Growth Lead", "Business Development Manager", "Account Director", "Head of Operations"];

const BY_EMAIL = new Map(SIGNATURES.map((s) => [s.email.trim().toLowerCase(), s]));

/** A small, stable hash so a person's placeholder title never changes between calls. */
const pick = (key: string, n: number) => [...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % n;

function placeholderFor(email: string, name: string | null | undefined): Signature {
  const fullName = name?.trim() || email.split("@")[0].replace(/[._-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return { email, firstName: fullName.split(/\s+/)[0], fullName, title: PLACEHOLDER_TITLES[pick(email, PLACEHOLDER_TITLES.length)], placeholder: true };
}

/** The sender's hardcoded signature, else (while placeholders are on) a stable placeholder built from their name. */
export function signatureFor(email: string | null | undefined, name?: string | null): Signature | null {
  const key = email?.trim().toLowerCase();
  if (!key) return null;
  return BY_EMAIL.get(key) ?? (USE_PLACEHOLDERS ? placeholderFor(key, name) : null);
}

/** The sign-off and signature block that ends every email (§7, §14). */
export const signatureBlock = (s: Pick<Signature, "firstName" | "fullName" | "title">) => `${s.firstName}\n${s.fullName}, ${s.title}, ${SIGNATURE_COMPANY}`;

/** What the agent gets with every emailing tool call. */
export const signatureOut = (s: Signature | null) =>
  s ? { firstName: s.firstName, fullName: s.fullName, title: s.title, company: SIGNATURE_COMPANY, block: signatureBlock(s), placeholder: Boolean(s.placeholder) } : null;

export const NO_SIGNATURE = (who: string) => `No signature is set up for ${who}. Add one to src/lib/outreach/signatures.ts; a signature is never invented (§14).`;

/**
 * Ends a body with the signature. A body that already ends with it is left alone, and one that ends on the
 * sender's first name alone (templates often end "{{my_first_name}}") loses that line, so the name isn't signed twice.
 */
export function withSignature(body: string, s: Signature): string {
  const block = signatureBlock(s);
  const lines = body.replace(/\r\n/g, "\n").trimEnd().split("\n");
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  const text = lines.join("\n");
  if (text.endsWith(block)) return text;
  if (lines.length && lines[lines.length - 1].trim() === s.firstName) lines.pop();
  const rest = lines.join("\n").trimEnd();
  return rest ? `${rest}\n\n${block}` : block;
}
