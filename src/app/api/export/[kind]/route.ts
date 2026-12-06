import { getUser } from "@/lib/auth";
import { ctxOf, service } from "@/server/services/base";
import { EXPORT_KINDS, ExportService, type ExportKind } from "@/server/services/export.service";
import { PlanService } from "@/server/plans/plan.service";
import { upgradeMessage } from "@/server/plans/plans";

export const dynamic = "force-dynamic";

const plain = (text: string, status: number) => new Response(text, { status, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });

function isPrefetch(req: Request): boolean {
  const h = req.headers;
  return /prefetch|prerender/i.test(`${h.get("purpose") ?? ""} ${h.get("sec-purpose") ?? ""} ${h.get("x-purpose") ?? ""} ${h.get("x-moz") ?? ""}`) || h.has("next-router-prefetch");
}

export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  if (isPrefetch(req)) return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  const me = await getUser();
  if (!me) return plain("Please sign in.", 401);
  const { kind } = await params;
  if (!(EXPORT_KINDS as readonly string[]).includes(kind)) return plain("Unknown download.", 404);
  if (kind === "leads" && !(await (await service(PlanService)).has(me.orgId, "leadCsv"))) return plain(upgradeMessage("leadCsv"), 402);
  const file = await (await service(ExportService)).csv(ctxOf(me), kind as ExportKind);
  if (!file) return plain("Only an organization owner or admin can download this.", 403);
  return new Response(file.stream, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${file.filename}"`, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
