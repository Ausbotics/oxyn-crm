import "@/app/styles/landing-ink.css";

export type InkName = "people" | "notifications" | "bd-dashboard" | "clients" | "pipeline";

/**
 * A hand-inked illustration (black line, grey fill) beside a section's copy. Each comes in a light
 * and a dark version; CSS shows the one that matches the theme, and the hidden one is never fetched
 * because both load lazily. Decorative: the copy beside it says the same thing in words.
 */
export function Ink({ name, className }: { name: InkName; className?: string }) {
  return (
    <div className={`ld-ink${className ? ` ${className}` : ""}`} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="ld-ink-l" src={`/landing/ink/${name}-light.webp`} alt="" width={1254} height={1254} loading="lazy" decoding="async" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="ld-ink-d" src={`/landing/ink/${name}-dark.webp`} alt="" width={1254} height={1254} loading="lazy" decoding="async" />
    </div>
  );
}
