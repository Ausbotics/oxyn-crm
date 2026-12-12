import { TeamError } from "@/server/services/team.service";
import { logError } from "@/lib/log";

export function text(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export function problem(
  err: unknown,
  what: string,
): { error: string; field?: string } {
  if (err instanceof TeamError)
    return { error: err.message, field: (err as { field?: string }).field };
  logError(`[oxyn] ${what}`, err);
  return { error: "Something went wrong just now. Please try again." };
}
