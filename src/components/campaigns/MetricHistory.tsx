import { deleteEntryAction } from "@/app/campaign-actions";
import { ConfirmButton } from "@/components/ConfirmButton";
import type { MetricSummary } from "@/lib/campaigns";

export const num = (n: number) => n.toLocaleString("en");
export const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${num(Math.abs(n))}`;
export const tone = (n: number | null) => (n == null || n === 0 ? "cp-flat" : n > 0 ? "cp-up" : "cp-down");

export function MetricHistory({ campaignId, s, manager }: { campaignId: string; s: MetricSummary; manager: boolean }) {
  if (s.history.length === 0) return null;
  return (
    <details className="cp-history">
      <summary>Daily history ({s.history.length})</summary>
      <table className="cp-people">
        <caption className="sr-only">{s.metric.name} by day</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Count</th>
            <th scope="col">Change</th>
            {manager && <th scope="col">
              <span className="sr-only">Delete</span>
            </th>}
          </tr>
        </thead>
        <tbody>
          {s.history.map((h) => (
            <tr key={h.day}>
              <th scope="row">{h.day}</th>
              <td>{num(h.value)}</td>
              <td className={tone(h.change)}>{h.change == null ? "–" : signed(h.change)}</td>
              {manager && (
                <td>
                  <form action={deleteEntryAction.bind(null, campaignId, s.metric.id, h.day)}>
                    <ConfirmButton label="Delete" confirmLabel="Sure?" className="a-btn a-btn-sm a-btn-ghost" />
                  </form>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
