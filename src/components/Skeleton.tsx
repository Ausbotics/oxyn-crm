import type { CSSProperties } from "react";

/** A muted shimmering block. Size with w/h (number = px, or any CSS length). Server component, no JS. */
export function Skeleton({ w, h, r, circle, className }: { w?: number | string; h?: number | string; r?: number | string; circle?: boolean; className?: string }) {
  const px = (v: number | string) => (typeof v === "number" ? `${v}px` : v);
  const style = {
    ...(w !== undefined && { "--sk-w": px(w) }),
    ...(h !== undefined && { "--sk-h": px(h) }),
    ...(r !== undefined && { "--sk-r": px(r) }),
  } as CSSProperties;
  return <span className={`sk${circle ? " sk-circle" : ""}${className ? ` ${className}` : ""}`} style={style} aria-hidden="true" />;
}

/** Wraps a page's skeleton so screen readers hear one "loading" instead of nothing. */
export function SkeletonPage({ label = "Loading", children }: { label?: string; children: React.ReactNode }) {
  return (
    <div className="sk-page" role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

/** Title and subtitle, like PageHead. */
export function SkeletonHead({ sub = true, wide = 220 }: { sub?: boolean; wide?: number }) {
  return (
    <div className="sk-head">
      <Skeleton w={wide} h={30} r={10} />
      {sub && <Skeleton w="min(420px, 70%)" h={14} />}
    </div>
  );
}

export function SkeletonStats({ cols = 4 }: { cols?: number }) {
  return (
    <div className="sk-stats" style={{ "--cols": cols } as CSSProperties}>
      {Array.from({ length: cols }, (_, i) => (
        <div className="sk-stat" key={i}>
          <Skeleton w={70} h={12} />
          <Skeleton w={90} h={30} r={8} />
          <Skeleton w={110} h={11} />
        </div>
      ))}
    </div>
  );
}

/** List rows: an optional round avatar, two lines of text, and a trailing chip. */
export function SkeletonRows({ rows = 5, avatar = false, trailing = true }: { rows?: number; avatar?: boolean; trailing?: boolean }) {
  return (
    <>
      {Array.from({ length: rows }, (_, i) => (
        <div className="sk-row" key={i}>
          {avatar && <Skeleton w={36} h={36} circle />}
          <div className="sk-row-main">
            <Skeleton w={`${55 + ((i * 17) % 30)}%`} h={14} />
            <Skeleton w={`${30 + ((i * 11) % 25)}%`} h={11} />
          </div>
          {trailing && <Skeleton w={64} h={22} r={999} />}
        </div>
      ))}
    </>
  );
}

/** A card with an optional heading bar. Children go below it. */
export function SkeletonCard({ title = true, children }: { title?: boolean; children?: React.ReactNode }) {
  return (
    <div className="sk-card">
      {title && (
        <div className="sk-card-head">
          <Skeleton w={150} h={16} />
        </div>
      )}
      {children}
    </div>
  );
}

export function SkeletonListCard({ rows = 5, avatar = false, title = true }: { rows?: number; avatar?: boolean; title?: boolean }) {
  return (
    <SkeletonCard title={title}>
      <SkeletonRows rows={rows} avatar={avatar} />
    </SkeletonCard>
  );
}

export function SkeletonChartCard({ h = 180 }: { h?: number }) {
  return (
    <SkeletonCard>
      <div className="sk-card-pad">
        <Skeleton h={h} r={12} />
      </div>
    </SkeletonCard>
  );
}

export function SkeletonTabs({ n = 3 }: { n?: number }) {
  return (
    <div className="sk-tabs">
      {Array.from({ length: n }, (_, i) => (
        <Skeleton key={i} w={84} h={32} r={999} />
      ))}
    </div>
  );
}
