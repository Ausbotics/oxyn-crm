import "server-only";
import { logError } from "@/lib/log";
import { CSV_BOM, csvRow } from "@/lib/csv-out";
import type { Repositories } from "@/server/repositories";
import type {
  ExportActivity,
  ExportCursor,
  ExportPage,
} from "@/server/repositories/contracts/report";
import { isManager, type Ctx } from "./base";

const PAGE = 500;
const MAX_ROWS = 100_000;

export const EXPORT_KINDS = ["leads", "activities", "payments"] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];

async function* pagesOf<T>(
  fetch: (after: ExportCursor | null) => Promise<ExportPage<T>>,
): AsyncGenerator<T> {
  let after: ExportCursor | null = null;
  do {
    const page: ExportPage<T> = await fetch(after);
    yield* page.rows;
    after = page.next;
  } while (after);
}

async function* newestFirst(
  a: AsyncGenerator<ExportActivity>,
  b: AsyncGenerator<ExportActivity>,
): AsyncGenerator<ExportActivity> {
  let x = await a.next();
  let y = await b.next();
  while (!x.done || !y.done) {
    if (y.done || (!x.done && x.value.at.getTime() >= y.value.at.getTime())) {
      yield x.value as ExportActivity;
      x = await a.next();
    } else {
      yield y.value;
      y = await b.next();
    }
  }
}

function dayIn(at: Date, timeZone: string): string {
  const fmt = (tz: string) => {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      })
        .formatToParts(at)
        .map((x) => [x.type, x.value]),
    );
    return `${p.year}-${p.month}-${p.day}`;
  };
  try {
    return fmt(timeZone);
  } catch {
    return fmt("UTC");
  }
}

export type ExportFile = {
  filename: string;
  stream: ReadableStream<Uint8Array>;
};

export class ExportService {
  constructor(private readonly repos: Repositories) {}

  async csv(
    ctx: Ctx,
    kind: ExportKind,
    now: Date = new Date(),
  ): Promise<ExportFile | null> {
    if (!isManager(ctx)) return null;
    const org = await this.repos.organizations.findById(ctx.orgId);
    const slug =
      (org?.slug ?? "").replace(/[^a-z0-9-]/gi, "").replace(/^-+|-+$/g, "") ||
      "export";
    const day = dayIn(now, org?.timezone ?? "UTC");
    await this.repos.audit.record({
      orgId: ctx.orgId,
      actorId: ctx.userId,
      action: "export.download",
      targetType: "organization",
      targetId: ctx.orgId,
      meta: { kind },
    });
    return {
      filename: `${slug}-${kind}-${day}.csv`,
      stream: this.stream(ctx, kind),
    };
  }

  private stream(ctx: Ctx, kind: ExportKind): ReadableStream<Uint8Array> {
    const lines = this.lines(ctx, kind);
    const enc = new TextEncoder();
    return new ReadableStream<Uint8Array>({
      async pull(controller) {
        try {
          let chunk = "";
          for (let i = 0; i < PAGE; i++) {
            const r = await lines.next();
            if (r.done) {
              if (chunk) controller.enqueue(enc.encode(chunk));
              controller.close();
              return;
            }
            chunk += r.value;
          }
          controller.enqueue(enc.encode(chunk));
        } catch (err) {
          logError("[export] stopped part way", err);
          controller.error(err);
        }
      },
      async cancel() {
        await lines.return(undefined);
      },
    });
  }

  private async *lines(ctx: Ctx, kind: ExportKind): AsyncGenerator<string> {
    const { header, rows } = this.source(ctx.orgId, kind);
    yield CSV_BOM + csvRow(header);
    let n = 0;
    for await (const row of rows) {
      if (n >= MAX_ROWS) {
        yield csvRow([`truncated at ${MAX_ROWS} rows`]);
        await this.repos.audit
          .record({
            orgId: ctx.orgId,
            actorId: ctx.userId,
            action: "export.truncated",
            targetType: "organization",
            targetId: ctx.orgId,
            meta: { kind, truncatedAt: MAX_ROWS },
          })
          .catch((err) => logError("[export] could not log the cut", err));
        return;
      }
      n++;
      yield csvRow(row);
    }
  }

  private source(
    orgId: string,
    kind: ExportKind,
  ): { header: string[]; rows: AsyncGenerator<unknown[]> } {
    const r = this.repos.reports;
    if (kind === "leads") {
      return {
        header: [
          "email",
          "name",
          "company",
          "city",
          "state",
          "country",
          "industry",
          "source",
          "tags",
          "stage",
          "deal_value_inr",
          "close_on",
          "activities",
          "contacted_at",
          "notes",
          "created_at",
        ],
        rows: (async function* () {
          for await (const l of pagesOf((after) =>
            r.exportLeads(orgId, after, PAGE),
          )) {
            yield [
              l.email,
              l.name,
              l.company,
              l.city,
              l.state,
              l.country,
              l.industry,
              l.source,
              l.tags,
              l.stage,
              l.dealValue,
              l.closeOn,
              l.activities,
              l.contactedAt,
              l.notes,
              l.createdAt,
            ];
          }
        })(),
      };
    }
    if (kind === "activities") {
      return {
        header: [
          "when",
          "kind",
          "person",
          "lead_email",
          "lead_name",
          "note",
          "replied",
        ],
        rows: (async function* () {
          const mail = pagesOf((after) => r.exportEmails(orgId, after, PAGE));
          const touch = pagesOf((after) =>
            r.exportTouchpoints(orgId, after, PAGE),
          );
          for await (const a of newestFirst(mail, touch))
            yield [
              a.at,
              a.kind,
              a.person,
              a.leadEmail,
              a.leadName,
              a.note,
              a.replied ? "yes" : "",
            ];
        })(),
      };
    }
    return {
      header: [
        "id",
        "created",
        "status",
        "amount",
        "currency",
        "refunded",
        "description",
      ],
      rows: (async function* () {
        for await (const p of pagesOf((after) =>
          r.exportPayments(orgId, after, PAGE),
        )) {
          yield [
            p.id,
            p.createdAt,
            p.status,
            p.amountMinor / 100,
            p.currency,
            p.refundedMinor / 100,
            p.description,
          ];
        }
      })(),
    };
  }
}
