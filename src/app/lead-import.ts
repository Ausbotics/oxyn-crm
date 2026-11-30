"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { mapHeaders, parseCsv } from "@/lib/csv";
import { isEmail } from "@/lib/format";
import { MAX_IMPORT_BYTES, MAX_IMPORT_ROWS, type ImportState, type LeadInput } from "@/lib/leads";
import { ctxOf, service } from "@/server/services/base";
import { LeadService } from "@/server/services/lead.service";

const FIELDS = ["name", "company", "title", "phone", "website", "city", "country", "industry", "source", "tags", "notes"] as const;

/** Anyone in the organization can import. Leads go into the current organization's list only; addresses already in it are skipped. */
export async function importLeads(_prev: ImportState, form: FormData): Promise<ImportState> {
  const user = await requireUser();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a CSV file first." };
  if (file.size > MAX_IMPORT_BYTES) return { error: `That file is too big. Please keep it under ${Math.round(MAX_IMPORT_BYTES / 1024 / 1024)} MB.` };
  if (!/\.(csv|txt)$/i.test(file.name) && !/csv|text\/plain/i.test(file.type)) return { error: "That doesn't look like a CSV file. In Google Sheets or Excel, choose File, then Download or Save as, then CSV." };

  let rows: string[][];
  try {
    rows = parseCsv(await file.text());
  } catch {
    return { error: "We couldn't read that file. Please check it is a CSV and try again." };
  }
  if (rows.length < 2) return { error: "That file has no leads in it. The first row should be the column names." };
  if (rows.length - 1 > MAX_IMPORT_ROWS) return { error: `That file has more than ${MAX_IMPORT_ROWS.toLocaleString("en-GB")} rows. Please split it into smaller files.` };

  const kinds = mapHeaders(rows[0]);
  const col = (k: string) => kinds.indexOf(k as never);
  const emailCol = col("email");
  if (emailCol < 0) return { error: `We couldn't find an email column. Name one column "Email" and try again.` };
  const firstCol = col("first");
  const lastCol = col("last");
  const nameCol = col("name");

  const clean = (v: string | undefined, max = 200) => {
    const s = (v ?? "").replace(/\0/g, "").trim().slice(0, max);
    return s === "" ? null : s;
  };

  const skipped: number[] = [];
  const seen = new Set<string>();
  const valid: LeadInput[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const email = (r[emailCol] ?? "").replace(/\0/g, "").trim().toLowerCase();
    if (!isEmail(email) || email.length > 254) {
      skipped.push(i);
      continue;
    }
    if (seen.has(email)) continue; // the same address twice in the file: the first one wins
    seen.add(email);
    const item = { email } as LeadInput;
    for (const f of FIELDS) {
      const c = col(f);
      item[f] = c >= 0 ? clean(r[c], f === "notes" ? 2000 : 200) : null;
    }
    if (nameCol < 0 && (firstCol >= 0 || lastCol >= 0)) {
      item.name = clean(`${firstCol >= 0 ? (r[firstCol] ?? "").trim() : ""} ${lastCol >= 0 ? (r[lastCol] ?? "").trim() : ""}`.trim());
    }
    valid.push(item);
  }

  if (valid.length === 0) return { added: 0, duplicates: 0, skipped, done: Date.now() };

  try {
    const leads = await service(LeadService);
    const { added, duplicates } = await leads.importRows(ctxOf(user), valid, { fileName: file.name, skipped: skipped.length });
    revalidatePath("/leads");
    return { added, duplicates, skipped, done: Date.now() };
  } catch (err) {
    console.error("[openrate] lead import failed", err);
    return { error: "Couldn't save just now. Nothing was added, so please try again." };
  }
}
