"use server";

import { logError } from "@/lib/log";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { COMPANY_FIELDS } from "@/lib/companies";
import { ctxOf, service } from "@/server/services/base";
import { CompanyService } from "@/server/services/company.service";

export type CompanyFormState = { error?: string; saved?: number };

export async function updateCompany(companyId: string, _prev: CompanyFormState, form: FormData): Promise<CompanyFormState> {
  const me = await requireUser();
  const raw: Record<string, string> = {};
  for (const { key } of COMPANY_FIELDS) {
    const v = form.get(key);
    raw[key] = typeof v === "string" ? v : "";
  }
  let res: Awaited<ReturnType<CompanyService["update"]>>;
  try {
    res = await (await service(CompanyService)).update(ctxOf(me), companyId, raw);
  } catch (err) {
    logError("[oxyn] could not update company", err);
    return { error: "Couldn't save just now. Please try again." };
  }
  if (!res.ok) return { error: res.error };
  revalidatePath("/companies");
  revalidatePath(`/companies/${companyId}`);
  revalidatePath("/leads");
  return { saved: Date.now() };
}
