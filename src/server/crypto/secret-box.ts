import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

export const SEALED_PREFIX = "enc:v1:";
const HKDF_INFO = "oxyn:slack-webhook:v1";
const IV_BYTES = 12;
const TAG_BYTES = 16;

let cached: { key: Buffer | null } | undefined;
let warnedNoKey = false;

function loadKey(): Buffer | null {
  if (cached) return cached.key;
  let key: Buffer | null = null;
  const explicit = process.env.SLACK_ENCRYPTION_KEY?.trim();
  if (explicit) {
    const raw = Buffer.from(explicit, "base64");
    if (raw.length !== 32) throw new Error("SLACK_ENCRYPTION_KEY must be 32 bytes, base64 encoded (openssl rand -base64 32)");
    key = raw;
  } else {
    const secret = process.env.BETTER_AUTH_SECRET?.trim();
    if (secret) key = Buffer.from(hkdfSync("sha256", secret, Buffer.alloc(0), HKDF_INFO, 32));
  }
  cached = { key };
  return key;
}

export function resetSecretBoxKey(): void {
  cached = undefined;
  warnedNoKey = false;
}

export function canSeal(): boolean {
  return loadKey() !== null;
}

export function isSealed(stored: string): boolean {
  return stored.startsWith(SEALED_PREFIX);
}

export function seal(plain: string): string {
  const key = loadKey();
  if (!key) {
    if (!warnedNoKey) {
      warnedNoKey = true;
      console.warn("[secret-box] neither SLACK_ENCRYPTION_KEY nor BETTER_AUTH_SECRET is set: Slack links are stored unencrypted");
    }
    return plain;
  }
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final(), cipher.getAuthTag()]);
  return `${SEALED_PREFIX}${iv.toString("base64url")}:${body.toString("base64url")}`;
}

export function open(stored: string | null | undefined): string | null {
  if (stored == null) return null;
  if (!isSealed(stored)) return stored;
  try {
    const key = loadKey();
    if (!key) throw new Error("no key configured");
    const [ivPart, bodyPart, extra] = stored.slice(SEALED_PREFIX.length).split(":");
    if (!ivPart || !bodyPart || extra !== undefined) throw new Error("malformed value");
    const iv = Buffer.from(ivPart, "base64url");
    const body = Buffer.from(bodyPart, "base64url");
    if (iv.length !== IV_BYTES || body.length < TAG_BYTES) throw new Error("malformed value");
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(body.subarray(body.length - TAG_BYTES));
    return Buffer.concat([decipher.update(body.subarray(0, body.length - TAG_BYTES)), decipher.final()]).toString("utf8");
  } catch (err) {
    console.error("[secret-box] could not decrypt a stored Slack link:", err instanceof Error ? err.message : "unknown error");
    return null;
  }
}

export function sealNullable(plain: string | null | undefined): string | null {
  return plain ? seal(plain) : null;
}
