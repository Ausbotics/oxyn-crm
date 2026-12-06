import type { CSSProperties, ReactNode } from "react";

export function ChartCard({
  title,
  note,
  aside,
  children,
  className = "",
}: {
  title: string;
  note?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`card chart ${className}`.trim()} aria-label={title}>
      <header className="chart-head">
        <div>
          <h2 className="card-title">{title}</h2>
          {note && <p className="chart-note">{note}</p>}
        </div>
        {aside && <div className="chart-aside">{aside}</div>}
      </header>
      {children}
    </section>
  );
}

export function ChartEmpty({ children }: { children: ReactNode }) {
  return <p className="chart-empty">{children}</p>;
}

export function ChartFoot({ children }: { children: ReactNode }) {
  return <p className="chart-foot">{children}</p>;
}

export function Legend({ items }: { items: { label: string; color: string; value?: ReactNode }[] }) {
  return (
    <div className="legend">
      {items.map((it) => (
        <span key={it.label}>
          <i style={{ "--c": it.color } as CSSProperties} />
          {it.label}
          {it.value !== undefined && it.value !== null && <b>{it.value}</b>}
        </span>
      ))}
    </div>
  );
}
