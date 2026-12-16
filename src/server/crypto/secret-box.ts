import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { env } from "@/env";
import { logError } from "@/lib/log";

export const SEALED_PREFIX = "enc:v1:";
const IV_BYTES = 12;
const TAG_BYTES = 16;

let cached: Buffer | undefined;

// Slack links saved before SLACK_ENCRYPTION_KEY existed were sealed with a key derived from
// BETTER_AUTH_SECRET. Keep deriving that key when no explicit key is set, or those links stop decrypting.
const HKDF_INFO = "oxyn:slack-webhook:v1";

function loadKey(): Buffer {
  if (cached) return cached;
  if (process.env.SLACK_ENCRYPTION_KEY?.trim()) return (cached = env.slackEncryptionKey);
  const secret = env.authSecret;
  if (!secret) return (cached = env.slackEncryptionKey); // throws the "not set" error
  return (cached = Buffer.from(hkdfSync("sha256", secret, Buffer.alloc(0), HKDF_INFO, 32)));
}

export function resetSecretBoxKey(): void {
  cached = undefined;
}

export function seal(plain: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", loadKey(), iv);
  const body = Buffer.concat([
    cipher.update(plain, "utf8"),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  return `${SEALED_PREFIX}${iv.toString("base64url")}:${body.toString("base64url")}`;
}

export function open(stored: string | null | undefined): string | null {
  if (stored == null) return null;
  try {
    if (!stored.startsWith(SEALED_PREFIX))
      throw new Error("not an encrypted value");
    const [ivPart, bodyPart, extra] = stored
      .slice(SEALED_PREFIX.length)
      .split(":");
    if (!ivPart || !bodyPart || extra !== undefined)
      throw new Error("malformed value");
    const iv = Buffer.from(ivPart, "base64url");
    const body = Buffer.from(bodyPart, "base64url");
    if (iv.length !== IV_BYTES || body.length < TAG_BYTES)
      throw new Error("malformed value");
    const decipher = createDecipheriv("aes-256-gcm", loadKey(), iv);
    decipher.setAuthTag(body.subarray(body.length - TAG_BYTES));
    return Buffer.concat([
      decipher.update(body.subarray(0, body.length - TAG_BYTES)),
      decipher.final(),
    ]).toString("utf8");
  } catch (err) {
    logError("[secret-box] could not decrypt a stored Slack link", err);
    return null;
  }
}

export function sealNullable(plain: string | null | undefined): string | null {
  return plain ? seal(plain) : null;
}
