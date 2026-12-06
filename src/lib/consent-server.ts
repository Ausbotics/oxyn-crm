import { cookies } from "next/headers";
import { allows, CONSENT_COOKIE, parseConsent, type Consent, type ConsentCategory } from "@/lib/consent";

export async function getConsent(): Promise<Consent | null> {
  return parseConsent((await cookies()).get(CONSENT_COOKIE)?.value);
}

export async function hasConsent(category: ConsentCategory): Promise<boolean> {
  return allows(await getConsent(), category);
}
