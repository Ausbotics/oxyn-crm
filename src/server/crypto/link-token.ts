import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { derivedKey } from "./keys";

/**
 * Link tokens (share links, invite links, legacy email links) are bearer secrets. The database keeps
 *  - a SHA-256 hash, which is what lookups compare against, and
 *  - where the app must show the link again, the token encrypted with AES-256-GCM.
 * A copy of the database alone is then not enough to open anyone's links.
 */

const PREFIX = "enc:t1:";
const LABEL = "oxyn:link-token:v1";
const IV_BYTES = 12;
const TAG_BYTES = 16;

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export function isSealedToken(stored: string): boolean {
  return stored.startsWith(PREFIX);
}

export function sealToken(token: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", derivedKey(LABEL), iv);
  const body = Buffer.concat([
    cipher.update(token, "utf8"),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  return `${PREFIX}${iv.toString("base64url")}:${body.toString("base64url")}`;
}

/** The token for display. Rows written before encryption hold the plain token until the backfill seals them. */
export function openToken(stored: string | null | undefined): string | null {
  if (stored == null) return null;
  if (!isSealedToken(stored)) return stored;
  try {
    const [ivPart, bodyPart] = stored.slice(PREFIX.length).split(":");
    const iv = Buffer.from(ivPart ?? "", "base64url");
    const body = Buffer.from(bodyPart ?? "", "base64url");
    if (iv.length !== IV_BYTES || body.length < TAG_BYTES) return null;
    const decipher = createDecipheriv("aes-256-gcm", derivedKey(LABEL), iv);
    decipher.setAuthTag(body.subarray(body.length - TAG_BYTES));
    return Buffer.concat([
      decipher.update(body.subarray(0, body.length - TAG_BYTES)),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    return null;
  }
}
