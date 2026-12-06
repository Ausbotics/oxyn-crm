"use client";

import type { ReactNode } from "react";
import { allows, type ConsentCategory } from "@/lib/consent";
import { useConsent } from "@/lib/client/consent";

export function ConsentGate({ category, children, fallback = null }: { category: ConsentCategory; children: ReactNode; fallback?: ReactNode }) {
  const consent = useConsent();
  return <>{allows(consent, category) ? children : fallback}</>;
}
