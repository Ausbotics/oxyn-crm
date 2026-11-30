import { initialsOf, splitTags, tidySite } from "./lead-format";
import type { LeadValues } from "./LeadFields";

export function LeadPreview({ values }: { values: LeadValues }) {
  const email = values.email.trim();
  const name = values.name.trim();
  const tags = splitTags(values.tags);
  const line = [values.company.trim(), values.title.trim()].filter(Boolean).join(" · ");
  const site = tidySite(values.website);
  return (
    <div className="lp" aria-live="off">
      <span className="a-avatar lp-avatar" aria-hidden="true">{initialsOf(name, email)}</span>
      <div className="lp-body">
        <b className={name || email ? undefined : "faint"}>{name || email || "Their name"}</b>
        {name && <span className="lp-sub">{email || "their email"}</span>}
        {line && <span className="lp-sub">{line}</span>}
        {site && <span className="lp-sub">{site}</span>}
        {tags.length > 0 && (
          <span className="lp-tags">
            {tags.map((t) => (
              <span className="lf-chip" key={t}>{t}</span>
            ))}
          </span>
        )}
      </div>
      <span className="a-cap lp-status">Open</span>
    </div>
  );
}
