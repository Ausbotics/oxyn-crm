import Link from "next/link";
import { ChartCard, ChartEmpty, ChartFoot, FOLLOW_UP, Legend, StackBar, followUpSlices } from "@/components/charts";
import { Avatar } from "@/components/ui";
import { FEW, FOLLOW_UP_ORDER, neededFollowUp, rateText, type PersonFollowThrough } from "@/lib/insights-analysis";

const reminders = (n: number) => (n === 1 ? "reminder" : "reminders");

const SHOWN = FOLLOW_UP_ORDER.filter((k) => k !== "closed");

export function FollowThroughByPerson({ rows, meId }: { rows: PersonFollowThrough[]; meId: string }) {
  const any = rows.some((r) => r.tally.due > 0);
  const enough = rows.filter((r) => neededFollowUp(r.tally) >= FEW);
  const few = rows.filter((r) => r.tally.due > 0 && neededFollowUp(r.tally) < FEW);
  const justDue = rows.filter((r) => r.tally.due === 0 && r.tally.recent > 0);
  const none = rows.filter((r) => r.tally.due === 0 && r.tally.recent === 0);
  const names = (list: PersonFollowThrough[]) => list.map((r) => (r.id === meId ? "you" : r.name)).join(", ");

  const row = (r: PersonFollowThrough) => {
    const { onTime, late, closed } = r.tally;
    const needed = neededFollowUp(r.tally);
    const followed = onTime + late;
    const share = rateText(followed, needed);
    const closedWords = closed > 0 ? `, ${closed} closed as not needed` : "";
    return (
      <li className="ft-row" key={r.id}>
        <Link className="who-name" href={r.id === meId ? "/insights" : `/insights?user=${r.id}`} title={`See ${r.name}'s insights`}>
          <Avatar name={r.name} admin={r.admin} />
          <span>{r.id === meId ? `${r.name} (you)` : r.name}</span>
        </Link>
        <div className="ft-bar">
          <StackBar slices={followUpSlices({ ...r.tally, closed: 0 })} label={`${r.name}, ${needed} follow-up ${reminders(needed)} needed${closedWords}`} />
        </div>
        <span className="ft-fig">
          {needed === 0 ? "none needed one" : share !== null ? <><b>{share}</b> followed up</> : <><b>{followed} of {needed}</b> followed up</>}
        </span>
        <span className="ft-n">
          {needed} due
          {closed > 0 && <small>+{closed} closed</small>}
        </span>
      </li>
    );
  };

  return (
    <ChartCard
      title="Follow-through, person by person"
      note={`How much of each person's due follow-ups went out (reminders closed as not needed are left out). Fewer than ${FEW} is too few to compare, so those are listed apart`}
      aside={any ? <Legend items={SHOWN.map((k) => ({ label: FOLLOW_UP[k].label, color: FOLLOW_UP[k].color }))} /> : undefined}
    >
      {!any ? (
        <ChartEmpty>
          {justDue.length > 0
            ? "Reminders have only just come due (in the last 2 days), so there is nothing to compare yet."
            : "No follow-up reminders came due for anyone in the last 30 days."}
        </ChartEmpty>
      ) : (
        <>
          {enough.length > 0 && <ul className="ft-rows">{enough.map(row)}</ul>}
          {few.length > 0 && (
            <>
              <p className="ft-split">Fewer than {FEW} due, too few to compare</p>
              <ul className="ft-rows ft-few">{few.map(row)}</ul>
            </>
          )}
          {(justDue.length > 0 || none.length > 0) && (
            <ChartFoot>
              {justDue.length > 0 && <>Only came due in the last 2 days, not counted yet: {names(justDue)}. </>}
              {none.length > 0 && <>Nothing came due for {names(none)}.</>}
            </ChartFoot>
          )}
        </>
      )}
    </ChartCard>
  );
}
