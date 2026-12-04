import "server-only";
import { toCsv } from "@/lib/csv-out";
import { readLeadFilters } from "@/lib/leads";
import type { Repositories } from "@/server/repositories";
import { isManager, type Ctx } from "./base";

const PAGE = 500;
const MAX_ROWS = 50_000;

export const EXPORT_KINDS = ["leads", "activities", "payments"] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];

/** CSV downloads for backups and for people who leave. Owners and admins only, one organization at a time, and every download is logged. */
export class ExportService {
  constructor(private readonly repos: Repositories) {}

  async csv(ctx: Ctx, kind: ExportKind): Promise<{ filename: string; body: string } | null> {
    if (!isManager(ctx)) return null;
    const org = await this.repos.organizations.findById(ctx.orgId);
    const day = new Date().toISOString().slice(0, 10);
    const slug = (org?.slug ?? "export").replace(/[^a-z0-9-]/gi, "");
    const body = kind === "leads" ? await this.leads(ctx) : kind === "activities" ? await this.activities(ctx) : await this.payments(ctx);
    await this.repos.audit.record({ orgId: ctx.orgId, actorId: ctx.userId, action: "export.download", targetType: "organization", targetId: ctx.orgId, meta: { kind } });
    return { filename: `${slug}-${kind}-${day}.csv`, body };
  }

  private async leads(ctx: Ctx): Promise<string> {
    const filters = readLeadFilters(new URLSearchParams());
    const rows: unknown[][] = [];
    for (let offset = 0; offset < MAX_ROWS; offset += PAGE) {
      const page = await this.repos.leads.list(ctx.orgId, filters, ctx.userId, { limit: PAGE, offset });
      for (const l of page) {
        rows.push([l.email, l.name, l.company, l.city, l.state, l.country, l.industry, l.source, l.tags, l.stage, l.dealValue, l.closeOn, l.activities, l.contactedAt, l.notes, l.createdAt]);
      }
      if (page.length < PAGE) break;
    }
    return toCsv(["email", "name", "company", "city", "state", "country", "industry", "source", "tags", "stage", "deal_value_inr", "close_on", "activities", "contacted_at", "notes", "created_at"], rows);
  }

  private async activities(ctx: Ctx): Promise<string> {
    const list = await this.repos.reports.activities(ctx.orgId, MAX_ROWS);
    return toCsv(["when", "kind", "person", "lead_email", "lead_name", "note", "replied"], list.map((a) => [a.at, a.kind, a.person, a.leadEmail, a.leadName, a.note, a.replied ? "yes" : ""]));
  }

  private async payments(ctx: Ctx): Promise<string> {
    const list = await this.repos.payments.list(ctx.orgId, { limit: 5000 });
    return toCsv(["id", "created", "status", "amount", "currency", "refunded", "description"], list.map((p) => [p.id, p.createdAt, p.status, p.amount.amountMinor / 100, p.amount.currency, p.refunded.amountMinor / 100, p.description]));
  }
}
