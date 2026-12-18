import "server-only";
import { createRemoteJWKSet, jwtVerify } from "jose";
import * as z from "zod";
import type { VerifiedIdentity } from "./types";

const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];
const GOOGLE_JWKS_URL = new URL("https://www.googleapis.com/oauth2/v3/certs");
/** Google signs ID tokens with RS256 only; anything else is refused before the signature is looked at. */
const ALGORITHMS = ["RS256"];
/** The token comes straight from Google's token endpoint, so it is minutes old at most. */
const MAX_TOKEN_AGE = "10m";
const CLOCK_TOLERANCE_SECONDS = 30;

// One key set per process: jose caches Google's keys and refetches only when it meets an unknown key id.
const googleKeys = createRemoteJWKSet(GOOGLE_JWKS_URL, {
  timeoutDuration: 10_000,
  cooldownDuration: 30_000,
  cacheMaxAge: 60 * 60_000,
});

/**
 * The claims this app relies on. jwtVerify has already checked the signature, iss, aud, exp and iat; this
 * checks the shape of the rest and that Google vouches for the email.
 */
const claimsSchema = z.object({
  sub: z.string().min(1).max(255),
  email: z.email().max(254),
  email_verified: z.literal(true),
  exp: z.number().int().positive(),
  iat: z.number().int().positive(),
  azp: z.string().optional(),
  name: z.string().max(200).optional(),
});

export type IdTokenFailure =
  | "missing_token"
  | "bad_signature"
  | "expired"
  | "claim_check_failed"
  | "email_not_verified"
  | "bad_claims"
  | "keys_unavailable";

export type IdTokenResult = { ok: true; identity: VerifiedIdentity } | { ok: false; reason: IdTokenFailure };

/**
 * Verifies a Google ID token on the server: signature against Google's published keys, issuer, audience
 * (this app's client id), expiry and age, then the claims. Never throws, and never returns or logs the token.
 */
export async function verifyGoogleIdToken(token: unknown, clientId: string): Promise<IdTokenResult> {
  if (typeof token !== "string" || !token) return { ok: false, reason: "missing_token" };
  let payload: unknown;
  try {
    ({ payload } = await jwtVerify(token, googleKeys, {
      issuer: GOOGLE_ISSUERS,
      audience: clientId,
      algorithms: ALGORITHMS,
      maxTokenAge: MAX_TOKEN_AGE,
      clockTolerance: CLOCK_TOLERANCE_SECONDS,
      requiredClaims: ["sub", "exp", "iat"],
    }));
  } catch (err) {
    return { ok: false, reason: failureOf(err) };
  }

  const parsed = claimsSchema.safeParse(payload);
  if (!parsed.success) {
    const unverified = parsed.error.issues.some((i) => i.path[0] === "email_verified");
    return { ok: false, reason: unverified ? "email_not_verified" : "bad_claims" };
  }
  const claims = parsed.data;
  // With one audience azp is optional, but when present it must name this app too.
  if (claims.azp !== undefined && claims.azp !== clientId) return { ok: false, reason: "claim_check_failed" };

  return {
    ok: true,
    identity: {
      subject: claims.sub,
      email: claims.email.toLowerCase(),
      emailVerified: true,
      name: claims.name?.trim() || undefined,
    },
  };
}

// jose's error codes, not its classes: a class check fails when the library is loaded twice.
const SIGNATURE_PROBLEMS = new Set([
  "ERR_JWS_SIGNATURE_VERIFICATION_FAILED",
  "ERR_JWS_INVALID",
  "ERR_JWT_INVALID",
  "ERR_JWKS_NO_MATCHING_KEY",
  "ERR_JWKS_MULTIPLE_MATCHING_KEYS",
  "ERR_JOSE_ALG_NOT_ALLOWED",
  "ERR_JOSE_NOT_SUPPORTED",
]);

function failureOf(err: unknown): IdTokenFailure {
  const code = typeof err === "object" && err !== null && "code" in err ? String(err.code) : "";
  if (code === "ERR_JWT_EXPIRED") return "expired";
  // iss, aud, iat or token age.
  if (code === "ERR_JWT_CLAIM_VALIDATION_FAILED") return "claim_check_failed";
  if (SIGNATURE_PROBLEMS.has(code)) return "bad_signature";
  // Google's key set could not be fetched or read.
  return "keys_unavailable";
}
