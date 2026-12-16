import Link from "next/link";
import { CopyIconButton } from "@/components/Copy";
import type { LeadRow } from "@/lib/leads";
import { placeLine, splitTags } from "./lead-row-state";

export function LeadWhoCell({ r, label }: { r: LeadRow; label: string }) {
  const tagList = splitTags(r.tags);
  return (
      <div className="a-row-main lq-main">
        {r.name ? (
          <Link href={`/leads/${r.id}`} className="a-row-title" title={label}>
            {label}
          </Link>
        ) : (
          <span className="lq-email-line">
            <Link href={`/leads/${r.id}`} className="a-row-title" title={label}>
              {label}
            </Link>
            <CopyIconButton text={r.email} label="Copy email" />
          </span>
        )}
        {r.name && (
          <span className="a-row-sub lq-email-line">
            <span className="lq-email" title={r.email}>
              {r.email}
            </span>
            <CopyIconButton text={r.email} label="Copy email" />
          </span>
        )}
        {tagList.length > 0 && (
          <span className="lq-tags" title={tagList.join(", ")}>
            {tagList.slice(0, 2).map((t) => (
              <span className="lq-tag" key={t}>
                {t}
              </span>
            ))}
            {tagList.length > 2 && <span className="lq-tag lq-tag-more">+{tagList.length - 2}</span>}
          </span>
        )}
      </div>
  );
}

export function LeadCompanyCell({ r }: { r: LeadRow }) {
  const where = placeLine(r);
  return (
      <div className="lq-co">
        <span className="lq-co-name" title={r.company ?? undefined}>
          {r.company || <span className="lq-none">No company</span>}
        </span>
        {r.title && (
          <span className="lq-co-sub" title={r.title}>
            {r.title}
          </span>
        )}
        {where && (
          <span className="lq-co-sub lq-co-place" title={where}>
            {where}
          </span>
        )}
      </div>
  );
}
