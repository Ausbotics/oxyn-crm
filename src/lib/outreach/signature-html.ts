/**
 * The HTML version of a sender's signature, for emails sent as HTML. Built for email clients: a table, inline
 * styles only, web-safe fonts, and the logo as a hosted PNG (Gmail and Outlook block SVG and data: images).
 * The plain-text block in signatures.ts stays the source of truth; this shows the same name, title and company.
 */
import { SIGNATURE_COMPANY, signatureBlock, type Signature } from "./signatures";

const BRAND = "#5b4fe0";
const INK = "#111827";
const MUTED = "#4b5563";
const SOFT = "#6b7280";
const FONT = "Arial, Helvetica, sans-serif";

/** Where the app is served, for the logo's address. Same order as the rest of the app. */
export const publicBaseUrl = () => (process.env.BETTER_AUTH_URL?.trim() || process.env.APP_URL?.trim() || "http://localhost:3000").replace(/\/+$/, "");
export const logoUrl = (base = publicBaseUrl()) => `${base}/brand/oxyn-logo-128.png`;

const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The signature block: logo, a brand-coloured rule, then name, title and company, and the sender's email. */
export function signatureHtml(s: Signature, base = publicBaseUrl()): string {
  const email = s.email ? `<div style="font-size:12px;line-height:18px;padding-top:4px;"><a href="mailto:${esc(s.email)}" style="color:${SOFT};text-decoration:none;">${esc(s.email)}</a></div>` : "";
  return [
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="auto" style="width:auto;border-collapse:collapse;font-family:${FONT};margin-top:4px;">`,
    `<tr>`,
    `<td width="66" style="width:66px;padding:0 14px 0 0;vertical-align:middle;">`,
    `<img src="${esc(logoUrl(base))}" width="52" height="52" alt="${SIGNATURE_COMPANY}" style="display:block;width:52px;height:52px;border:0;outline:none;border-radius:12px;">`,
    `</td>`,
    `<td style="border-left:2px solid ${BRAND};padding:2px 0 2px 14px;vertical-align:middle;">`,
    `<div style="font-size:15px;line-height:20px;font-weight:bold;color:${INK};">${esc(s.fullName)}</div>`,
    `<div style="font-size:13px;line-height:18px;color:${MUTED};">${esc(s.title)} &middot; <span style="color:${BRAND};font-weight:bold;">${SIGNATURE_COMPANY}</span></div>`,
    email,
    `</td>`,
    `</tr>`,
    `</table>`,
  ].join("");
}

/** Plain text to email-safe HTML paragraphs. */
export function textToHtml(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map((p) => `<p style="margin:0 0 14px;font-family:${FONT};font-size:14px;line-height:21px;color:${INK};">${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

/**
 * A whole email as HTML: the text (with its plain signature block taken off the end), the sender's first name as
 * the sign-off (§7), then the HTML signature.
 */
export function emailHtml(text: string, s: Signature, base = publicBaseUrl()): string {
  const block = signatureBlock(s);
  let body = text.replace(/\r\n/g, "\n").trimEnd();
  if (body.endsWith(block)) body = body.slice(0, -block.length).trimEnd();
  const lines = body.split("\n");
  if (lines[lines.length - 1]?.trim() === s.firstName) body = lines.slice(0, -1).join("\n").trimEnd();
  const signOff = `<p style="margin:0 0 10px;font-family:${FONT};font-size:14px;line-height:21px;color:${INK};">${esc(s.firstName)}</p>`;
  return `<div>${textToHtml(body)}${signOff}${signatureHtml(s, base)}</div>`;
}
