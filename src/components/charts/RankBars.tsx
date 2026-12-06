import type { CSSProperties, ReactNode } from "react";
import { pct } from "./colors";

export type RankRow = {
  label: string;
  value: number;
  color?: string;
  quiet?: boolean;
  note?: ReactNode;
};

export function RankBars({ rows, total, max, labelWidth }: { rows: RankRow[]; total: number; max?: number; labelWidth?: number }) {
  const top = Math.max(1, max ?? Math.max(...rows.map((r) => r.value)));
  return (
    <div className="hbars" style={labelWidth ? ({ "--label-w": `${labelWidth}px` } as CSSProperties) : undefined}>
      {rows.map((r) => (
        <div className="hbar" key={r.label}>
          <span title={r.label}>{r.label}</span>
          <span className="track">
            <span
              className={`fill${r.quiet ? " quiet" : ""}${r.value ? "" : " none"}`}
              style={{ width: `${(r.value / top) * 100}%`, ...(r.color ? ({ "--c": r.color } as CSSProperties) : {}) }}
            />
          </span>
          <span className="n">
            <b>{r.value}</b> · {r.note ?? pct(r.value, total)}
          </span>
        </div>
      ))}
    </div>
  );
}
