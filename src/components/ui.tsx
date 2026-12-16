import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { STATUS_LABEL, STATUS_TAG } from "@/lib/format";
import type { EmailStatus } from "@/domain/types";

export function StatusTag({ status }: { status: EmailStatus }) {
  return <span className={`tag ${STATUS_TAG[status]}`}>{STATUS_LABEL[status]}</span>;
}

const AVATAR_HUES = ["coral", "orange", "sun", "lime", "green", "teal", "sky", "blue", "indigo", "violet", "magenta", "rose"] as const;
function avatarHue(name: string) {
  let h = 0;
  for (const ch of name.trim().toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_HUES[h % AVATAR_HUES.length];
}

export function Avatar({ name, admin = false }: { name: string; admin?: boolean }) {
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]!.toUpperCase())
      .join("") || "?";
  return (
    <span className={`avatar ${admin ? "avatar-admin" : ""}`} aria-hidden="true" style={{ "--av": `var(--g-${avatarHue(name)})`, "--av-wash": `var(--g-${avatarHue(name)}-wash)`, "--av-ink": `var(--g-${avatarHue(name)}-ink)` } as CSSProperties}>
      {initials}
    </span>
  );
}

export function Notice({ kind, children }: { kind: "ok" | "error" | "info"; children: ReactNode }) {
  return (
    <div className={`notice notice-${kind}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}

export function PageHead({
  title,
  sub,
  back,
  tag,
  children,
}: {
  title: ReactNode;
  sub?: ReactNode;
  back?: { href: string; label: string };
  tag?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="page-head">
      <div className="titles">
        {back && (
          <Link href={back.href} className="crumb">
            {back.label}
          </Link>
        )}
        <div className="title-row">
          <h1>{title}</h1>
          {tag}
        </div>
        {sub && <p className="muted">{sub}</p>}
      </div>
      {children && <div className="actions">{children}</div>}
    </div>
  );
}

export function CardHead({
  title,
  aside,
  children,
  sub,
  id,
  tone,
}: {
  title: string;
  aside?: ReactNode;
  children?: ReactNode;
  /** One line under the title saying what the card is for. */
  sub?: ReactNode;
  id?: string;
  tone?: "danger";
}) {
  if (!sub && !tone) {
    return (
      <div className="card-head">
        <h2 id={id}>{title}</h2>
        {aside && <span className="aside">{aside}</span>}
        {children}
      </div>
    );
  }
  return (
    <div className={`card-head os-head${tone === "danger" ? " os-head-danger" : ""}`}>
      <div className="os-head-main">
        <div className="os-head-text">
          <h2 id={id}>{title}</h2>
          {sub && <p className="os-sub">{sub}</p>}
        </div>
      </div>
      {(aside || children) && (
        <div className="os-head-aside">
          {aside && <span className="aside">{aside}</span>}
          {children}
        </div>
      )}
    </div>
  );
}

export function Stats({ children, label = "Summary", cols, tour }: { children: ReactNode; label?: string; cols?: number; tour?: string }) {
  return (
    <section className="stats" aria-label={label} data-tour={tour} style={cols ? ({ "--cols": cols } as CSSProperties) : undefined}>
      {children}
    </section>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="stat">
      <span className="l">{label}</span>
      <span className="v">{value}</span>
      <span className="sub">{sub ?? " "}</span>
    </div>
  );
}

export function PeoplePicker({
  people,
  meId,
  viewing,
  hrefFor,
  everyone,
  label,
}: {
  people: { id: string; name: string; role: string }[];
  meId: string;
  viewing: string;
  hrefFor: (id: string) => string;
  everyone?: { href: string; current: boolean; label?: string };
  label: string;
}) {
  return (
    <div className="people" role="group" aria-label={label}>
      <span className="lbl">Showing</span>
      {everyone && (
        <Link className="person-chip person-chip-all" href={everyone.href} aria-current={everyone.current ? "true" : undefined}>
          {everyone.label ?? "Everyone"}
        </Link>
      )}
      {people.map((p) => (
        <Link key={p.id} className="person-chip" href={hrefFor(p.id)} aria-current={p.id === viewing ? "true" : undefined}>
          <Avatar name={p.name} admin={p.role === "admin"} />
          {p.id === meId ? "You" : p.name}
        </Link>
      ))}
    </div>
  );
}

export function Empty({ title, children, action, small = false }: { title?: string; children?: ReactNode; action?: ReactNode; small?: boolean }) {
  return (
    <div className={`empty${small ? " empty-sm" : ""}`}>
      {title && <h2>{title}</h2>}
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

/** A locked feature: what it needs, and for owners and admins a way to the Billing page. */
export function UpgradeNote({ children, manager }: { children: ReactNode; manager: boolean }) {
  return (
    <div className="upgrade-note">
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" focusable="false">
        <rect x="3" y="7" width="10" height="7" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <p>{children}</p>
      {manager ? (
        <Link href="/billing#plans" className="a-btn a-btn-sm a-btn-ghost">
          See plans
        </Link>
      ) : (
        <span className="upgrade-note-who">Ask an owner or admin</span>
      )}
    </div>
  );
}
