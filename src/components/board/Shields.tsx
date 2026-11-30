import Link from "next/link";

type Period = { key: string; label: string; href: string };

/** The race choices drawn as shields: the one being shown is big and gold, the others small and grey. Each is a link. */
export function Shields({ periods, current, tour }: { periods: Period[]; current: string; tour?: string }) {
  return (
    <nav className="lb-shields" aria-label="Race period" data-tour={tour}>
      {periods.map((p) => {
        const on = p.key === current;
        const w = on ? 64 : 40;
        return (
          <Link key={p.key} href={p.href} scroll={false} className={on ? "lb-shield lb-shield-on" : "lb-shield"} aria-current={on ? "true" : undefined}>
            <svg width={w} height={Math.round((w * 52) / 46)} viewBox="0 0 46 52" aria-hidden="true" focusable="false">
              <path d="M4 6h38v20c0 13-10 21-19 24C14 47 4 39 4 26z" className="lb-sh-out" />
              <path d="M10 11h26v14c0 9-7 15-13 17-6-2-13-8-13-17z" className="lb-sh-in" />
            </svg>
            <span className="a-cap lb-shield-label">{p.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
