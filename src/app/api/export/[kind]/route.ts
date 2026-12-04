import { getUser } from "@/lib/auth";
import { ctxOf, service } from "@/server/services/base";
import { EXPORT_KINDS, ExportService, type ExportKind } from "@/server/services/export.service";

export const dynamic = "force-dynamic";

const plain = (text: string, status: number) => new Response(text, { status, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });

// GET /api/export/leads | activities | payments: this organization's data as a spreadsheet file. Owner or admin only.
export async function GET(_req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const me = await getUser();
  if (!me) return plain("Please sign in.", 401);
  const { kind } = await params;
  if (!(EXPORT_KINDS as readonly string[]).includes(kind)) return plain("Unknown download.", 404);
  const file = await (await service(ExportService)).csv(ctxOf(me), kind as ExportKind);
  if (!file) return plain("Only an organization owner or admin can download this.", 403);
  return new Response(file.body, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${file.filename}"`, "Cache-Control": "no-store" },
  });
}
