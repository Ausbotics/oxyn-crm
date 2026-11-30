import { TeamError } from "@/server/services/team.service";

/** Small helpers shared by the server action files (not itself a server action file). */

export function text(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

/** A rule message goes back to the screen; anything unexpected is logged and said plainly. */
export function problem(err: unknown, what: string): { error: string; field?: string } {
  if (err instanceof TeamError) return { error: err.message, field: (err as { field?: string }).field };
  console.error(`[openrate] ${what}`, err);
  return { error: "Something went wrong just now. Please try again." };
}
