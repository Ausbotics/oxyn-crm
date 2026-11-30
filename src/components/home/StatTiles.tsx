"use client";

import type { ServerFacts } from "@/components/game/GameData";
import { useMyGame } from "@/components/game/useMyGame";
import { Flame, Pencil, Person, Plane } from "./icons";

type Props = {
  /** Your own results show the streak; someone else's (an admin looking) don't. */
  self: boolean;
  facts?: ServerFacts;
  times?: string[];
  sent: number;
  sentMonth: number;
  /** Sent emails that were for a lead from the lead list. */
  leadEmails: number;
  /** Emails written down but not marked sent yet. */
  drafts: number;
};

function Tile({ color, icon, value, label, pill }: { color: string; icon: React.ReactNode; value: React.ReactNode; label: string; pill?: string }) {
  return (
    <div className={`a-tile a-c-${color}`}>
      <span className="a-badge a-badge-lg" aria-hidden="true">
        {icon}
      </span>
      <div className="h-tile-body">
        <span className="a-num">{value}</span>
        <span className="a-tile-label">{label}</span>
      </div>
      {pill && <span className="a-pill">{pill}</span>}
    </div>
  );
}

/** The headline numbers. The streak tile turns solid orange while a streak is running. */
export function StatTiles(p: Props) {
  const game = useMyGame(p.facts ?? ({ sent: 0, leadEmails: 0 } satisfies ServerFacts), p.times ?? []);
  const streak = game?.streak ?? 0;
  return (
    <div className="a-tiles h-tiles">
      {p.self && (
        <div className={`a-tile a-c-orange${streak > 0 ? " a-filled" : ""}`}>
          {streak > 0 ? <Flame size={30} /> : <Flame size={30} color="var(--a-grey-ink)" inner={null} />}
          <div className="h-tile-body">
            <span className="a-num">{game ? streak : " "}</span>
            <span className="a-tile-label">Day streak</span>
          </div>
        </div>
      )}
      <Tile color="blue" icon={<Plane size={22} />} value={p.sent} label="Emails sent" pill={p.sentMonth > 0 ? `${p.sentMonth} this month` : undefined} />
      <Tile color="purple" icon={<Person size={22} />} value={p.leadEmails} label="To leads" />
      <Tile color="grey" icon={<Pencil size={20} />} value={p.drafts} label="Not sent yet" />
    </div>
  );
}
