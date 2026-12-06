import type { CSSProperties } from "react";
import type { Slice } from "./colors";

export function StackBar({ slices, label }: { slices: Slice[]; label: string }) {
  const shown = slices.filter((s) => s.value > 0);
  const total = shown.reduce((n, s) => n + s.value, 0);
  if (!total) return <div className="stackbar-empty" role="img" aria-label={`${label}: nothing yet`} />;
  return (
    <div className="stackbar" role="img" aria-label={`${label}: ${shown.map((s) => `${s.label} ${s.value}`).join(", ")}`}>
      {shown.map((s) => (
        <span key={s.key} style={{ flexGrow: s.value, flexBasis: 0, "--c": s.color } as CSSProperties} data-tip={`${s.label} · ${s.value}`} />
      ))}
    </div>
  );
}
