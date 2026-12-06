import { getUser } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { LEAD_FIELDS, readLeadFilters } from "@/lib/leads";
import { ctxOf, service } from "@/server/services/base";
import { LeadDenied, LeadService } from "@/server/services/lead.service";
import { PlanLimitError } from "@/server/plans/plan.service";

export const dynamic = "force-dynamic";

const plain = (text: string, status: number) => new Response(text, { status, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });

export async function GET(req: Request) {
  const me = await getUser();
  if (!me) return plain("Please sign in.", 401);

  const filters = readLeadFilters(new URL(req.url).searchParams);
  let found;
  try {
    found = await (await service(LeadService)).exportRows(ctxOf(me), filters);
  } catch (err) {
    if (err instanceof LeadDenied) return plain("Only an organization owner or admin can download the lead list.", 403);
    if (err instanceof PlanLimitError) return plain(err.message, 402);
    throw err;
  }

  const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
  const rows: string[][] = [[...LEAD_FIELDS.map((f) => f.label), "Status", "Held or contacted by", "Contacted on"]];
  for (const { lead, heldByName } of found) {
    rows.push([...LEAD_FIELDS.map((f) => (lead[f.key] as string | null | undefined) ?? ""), lead.state, lead.state === "open" ? "" : (heldByName ?? ""), day(lead.contactedAt)]);
  }

  const slug = me.orgSlug.replace(/[^a-z0-9-]/gi, "").slice(0, 40) || "leads";
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${slug}-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
