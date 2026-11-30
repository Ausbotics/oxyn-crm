"use client";

import type { ReactNode } from "react";
import { allows, type ConsentCategory } from "@/lib/consent";
import { useConsent } from "@/lib/client/consent";

/**
 * Shows its children only once the visitor has said yes to this kind of storage.
 * Any future script (for example one that counts visits) goes inside <ConsentGate category="analytics">.
 * Nothing in the app uses one today.
 */
export function ConsentGate({ category, children, fallback = null }: { category: ConsentCategory; children: ReactNode; fallback?: ReactNode }) {
  const consent = useConsent();
  return <>{allows(consent, category) ? children : fallback}</>;
}
