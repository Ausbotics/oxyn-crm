import { cookies } from "next/headers";
import { allows, CONSENT_COOKIE, parseConsent, type Consent, type ConsentCategory } from "@/lib/consent";

/** The visitor's saved choice, or null when they have not made one yet. Server only. */
export async function getConsent(): Promise<Consent | null> {
  return parseConsent((await cookies()).get(CONSENT_COOKIE)?.value);
}

/** Server side "may I store this?". Use it before setting any cookie that is not strictly needed. */
export async function hasConsent(category: ConsentCategory): Promise<boolean> {
  return allows(await getConsent(), category);
}
