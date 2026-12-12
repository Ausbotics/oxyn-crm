import "server-only";
import { hkdfSync } from "node:crypto";
import { env } from "@/env";

/**
 * The secret every app encryption key is derived from: SLACK_ENCRYPTION_KEY when set (32 bytes, base64),
 * otherwise BETTER_AUTH_SECRET. Each use gets its own key through HKDF with a distinct label, so one
 * key never encrypts two kinds of data.
 */
function rootSecret(): Buffer {
  const explicit = process.env.SLACK_ENCRYPTION_KEY?.trim();
  if (explicit) return env.slackEncryptionKey;
  return Buffer.from(env.auth.secret, "utf8");
}

const cache = new Map<string, Buffer>();

export function derivedKey(label: string): Buffer {
  let key = cache.get(label);
  if (!key) {
    key = Buffer.from(
      hkdfSync("sha256", rootSecret(), Buffer.alloc(0), label, 32),
    );
    cache.set(label, key);
  }
  return key;
}

export function resetDerivedKeys(): void {
  cache.clear();
}
