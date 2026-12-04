import type { LeadRow } from "@/lib/leads";
import { placeLine, splitTags } from "./lead-row-state";

/** Who: name, email, the first two tags (the rest as "+n", all of them on hover). */
export function LeadWhoCell({ r, label }: { r: LeadRow; label: string }) {
  const tagList = splitTags(r.tags);
  return (
      <div className="a-row-main lq-main">
        <span className="a-row-title" title={label}>
          {label}
        </span>
        {r.name && (
          <span className="a-row-sub lq-email" title={r.email}>
            {r.email}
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

/** Where they work: company, role, place and industry. */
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
