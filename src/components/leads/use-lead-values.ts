"use client";

import { useState } from "react";
import type { LeadField } from "@/lib/leads";

export type LeadValues = Record<LeadField, string>;
export type LeadSuggestions = { companies?: string[]; industries?: string[]; countries?: string[]; sources?: string[]; tags?: string[] };

const EMPTY: LeadValues = { email: "", name: "", company: "", title: "", phone: "", website: "", city: "", country: "", industry: "", source: "", tags: "", notes: "" };

/** What's typed in the form. It lives with the pop-up so the preview and the save buttons can see it. */
export function useLeadValues(initial: Partial<Record<LeadField, string | null>> = {}) {
  const [values, setValues] = useState<LeadValues>(() => {
    const v = { ...EMPTY };
    for (const k of Object.keys(EMPTY) as LeadField[]) v[k] = initial[k] ?? "";
    return v;
  });
  const set = (key: LeadField, value: string) => setValues((v) => ({ ...v, [key]: value }));
  const reset = (keep: LeadField[] = []) => setValues((v) => ({ ...EMPTY, ...Object.fromEntries(keep.map((k) => [k, v[k]])) }));
  return { values, set, reset };
}
