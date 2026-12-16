import type { ReactNode } from "react";
import { CopyIconButton } from "@/components/Copy";

/** A link-safe href for a website someone typed without its scheme. */
export const webHref = (v: string | null | undefined) => (!v ? null : /^https?:\/\//i.test(v) ? v : `https://${v}`);
export const webLabel = (v: string) => v.replace(/^https?:\/\//i, "").replace(/\/$/, "");
/** "linkedin.com/in/priya-shah" → "priya-shah"; anything else as its plain web label. */
export const linkedinLabel = (v: string) => webLabel(v).replace(/^(www\.)?linkedin\.com\/(in|company)\//i, "").replace(/\/.*$/, "") || webLabel(v);

/** Line icons for the contact shortcuts (24px grid, drawn with the text colour). */
const ICON_PATHS: Record<string, ReactNode> = {
  Email: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m4 7 8 6 8-6" />
    </>
  ),
  Phone: <path d="M6.6 3.5h2.6l1.4 4-2 1.4a12 12 0 0 0 6.5 6.5l1.4-2 4 1.4v2.6a2 2 0 0 1-2.2 2A17 17 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z" />,
  LinkedIn: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M8 10.5V16M8 7.5v.01M12 16v-5.5M12 13a2.5 2.5 0 0 1 5 0v3" />
    </>
  ),
  Web: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </>
  ),
  "Based in": (
    <>
      <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </>
  ),
};

function QuickIcon({ name }: { name: string }) {
  const paths = ICON_PATHS[name];
  if (!paths) return <span className="k">{name}</span>;
  return (
    <svg className="rec-quick-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths}
    </svg>
  );
}

/** A row of contact shortcuts under the page title: an icon (named for screen readers) and the value. Empty values are left out. */
export function QuickLinks({ items }: { items: { k: string; v: string | null | undefined; href?: string | null; external?: boolean; copy?: string | null }[] }) {
  const shown = items.filter((i) => i.v);
  if (!shown.length) return null;
  return (
    <div className="rec-quick">
      {shown.map((i) => {
        const inner = (
          <>
            <QuickIcon name={i.k} />
            <span className="sr-only">{i.k}: </span>
            {i.v}
          </>
        );
        if (i.copy) {
          return (
            <span key={i.k} className="rec-quick-copy">
              {i.href ? (
                <a href={i.href} title={i.k} {...(i.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                  {inner}
                </a>
              ) : (
                <span title={i.k}>{inner}</span>
              )}
              <CopyIconButton text={i.copy} label={`Copy ${i.k.toLowerCase()}`} />
            </span>
          );
        }
        return i.href ? (
          <a key={i.k} href={i.href} title={i.k} {...(i.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            {inner}
          </a>
        ) : (
          <span key={i.k} title={i.k}>
            {inner}
          </span>
        );
      })}
    </div>
  );
}

export type FieldRow = [label: string, value: ReactNode];

/** Labelled groups of fields. A group with nothing filled in shows its labels with a dash. */
export function FieldGroups({ groups }: { groups: { title: string; rows: FieldRow[] }[] }) {
  return (
    <div className="rec-pad">
      {groups.map((g) => (
        <div className="rec-group" key={g.title}>
          <h3>{g.title}</h3>
          <dl className="rec-fields">
            {g.rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd className={v ? undefined : "none"}>{v || "—"}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}
