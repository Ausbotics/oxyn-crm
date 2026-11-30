"use client";

import { useState } from "react";
import { BoltGlyph, LockGlyph } from "./Icons";
import { Avatar, type Hue } from "./MockParts";

type Lead = { id: string; name: string; sub: string; hue: Hue; state: "open" | "held" | "contacted"; by?: string };

const LEADS: Lead[] = [
  { id: "priya", name: "Priya Sharma", sub: "Head of Operations · Globex", hue: "green", state: "open" },
  { id: "li", name: "Li Wei", sub: "Buyer · Initech", hue: "red", state: "held", by: "Sam" },
  { id: "asha", name: "Asha Rao", sub: "Founder · Hooli", hue: "blue", state: "contacted", by: "Daniel" },
  { id: "tom", name: "Tom Becker", sub: "Head of Sales · Umbra", hue: "teal", state: "open" },
];

/**
 * A piece of the lead list you can try. Press Email on an open lead and it becomes yours for 2 days, the way
 * it does in the app; the other two rows show a lead a teammate is holding and one already contacted.
 * Nothing is saved or sent: it is a picture with working buttons.
 */
export function LeadHold() {
  const [mine, setMine] = useState<string[]>([]);
  const last = mine[mine.length - 1];
  const lastName = LEADS.find((l) => l.id === last)?.name;

  return (
    <>
      <div className="ld-well">
      <div className="ld-appcard">
        <div className="ld-appcard-head">
          <h3>All leads</h3>
          <span>Shared with the team</span>
        </div>
        <ul>
          {LEADS.map((l) => {
            const held = mine.includes(l.id);
            return (
              <li key={l.id} className={l.state === "contacted" ? "ld-leadrow ld-leadrow-done" : "ld-leadrow"}>
                <Avatar name={l.name} hue={l.hue} size={40} solid />
                <span className="ld-lead-text">
                  <b>{l.name}</b>
                  <span>{l.sub}</span>
                </span>
                <span className="ld-lead-acts">
                  {l.state === "open" && !held && (
                    <>
                      <span className="ld-lead-pts">
                        <BoltGlyph />
                        +1
                      </span>
                      <button type="button" className="a-btn a-btn-sm" onClick={() => setMine([...mine, l.id])} aria-label={`Email ${l.name}`}>
                        Email
                      </button>
                    </>
                  )}
                  {held && (
                    <>
                      <span className="ld-lead-left">2 days left</span>
                      <span className="ld-lead-yours">Yours</span>
                    </>
                  )}
                  {l.state === "held" && (
                    <span className="ld-lead-lock">
                      <LockGlyph />
                      {l.by} has this · frees in 1 day
                    </span>
                  )}
                  {l.state === "contacted" && (
                    <span className="ld-lead-lock">
                      <LockGlyph />
                      Contacted by {l.by}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      </div>
      <p className="ld-example" aria-live="polite">
        {lastName ? (
          <>
            {lastName} is yours for 2 days. Nobody else on the team can email them.{" "}
            <button type="button" className="ld-inline-btn" onClick={() => setMine([])}>
              Put it back
            </button>
          </>
        ) : (
          "Try it: press Email. This is an example, and nothing is sent."
        )}
      </p>
    </>
  );
}
