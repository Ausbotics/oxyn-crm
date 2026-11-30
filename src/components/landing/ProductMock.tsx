"use client";

import { AnimatePresence, LayoutGroup, motion, useInView } from "motion/react";
import { useCalm } from "./useCalm";
import { useEffect, useRef, useState } from "react";
import { InsightsIcon, LeaderboardIcon, LeadsIcon, ResultsIcon, TeamIcon } from "@/components/ShellIcons";
import { BrandMark } from "@/components/BrandMark";
import { FlameIcon, LeadDoneIcon, StarIcon } from "./Icons";
import { Avatar, StatusTag, type Hue, type Status } from "./MockParts";

const EASE = [0.16, 1, 0.3, 1] as const;

/*
 * The scripted loop (about 9 seconds), in steps. Each number is when that step starts, in ms.
 * 0 start · 1 a new email to a lead is logged · 2 it is marked sent: +1 point and the streak reaches 7 days ·
 * 3 the lead becomes contacted (pulse) and a notice slides in · 4 +2 points for a lead · 5 you pass Sam in the league ·
 * 6 the notice leaves · 7 hold, then start again.
 */
const AT = [0, 700, 1400, 3000, 3700, 4500, 7300, 9200];
const LAST = AT.length - 1;
/** The step shown when motion is reduced: everything has happened, nothing moves. */
const STILL = 5;

type Row = { id: string; name: string; hue: Hue; subject: string; status: Status; when: string };

const OLDER: Row[] = [
  { id: "arjun", name: "Arjun Mehta", hue: "teal", subject: "Quick question about onboarding", status: "lead", when: "From the lead list" },
  { id: "ruth", name: "Ruth Adeyemi", hue: "pink", subject: "Following up on our call", status: "sent", when: "Follow-up due today" },
  { id: "tom", name: "Tom Becker", hue: "purple", subject: "The plan we talked about", status: "lead", when: "From the lead list" },
  { id: "ines", name: "Ines Moreau", hue: "green", subject: "Intro from Maya", status: "sent", when: "Sent yesterday" },
];

type Person = { id: string; name: string; hue: Hue; points: number; me?: boolean };

function league(step: number): Person[] {
  const you = step >= 4 ? 44 : step >= 2 ? 42 : 41;
  const people: Person[] = [
    { id: "maya", name: "Maya Chen", hue: "orange", points: 58 },
    { id: "sam", name: "Sam Ortiz", hue: "green", points: 43 },
    { id: "you", name: "You", hue: "blue", points: you, me: true },
    { id: "leo", name: "Leo Park", hue: "red", points: 27 },
  ];
  // You only change places at step 5, after the +2 has landed, so the move is its own moment.
  if (step >= 5) [people[1], people[2]] = [people[2], people[1]];
  return people;
}

function Place({ n }: { n: number }) {
  return <span className={`ld-place ld-place-${n}`}>{n}</span>;
}

/**
 * The animated picture of the app in the hero: an email to a lead is logged and marked sent, points pop,
 * the lead is contacted, the streak flame grows, you move up the weekly league and a notice slides in. It is only shown when the
 * recorded video is missing or will not load. It loops while it
 * is on screen and not paused; with reduced motion it shows the finished picture and does not move.
 */
export function ProductMock({ paused = false }: { paused?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.3 });
  const reduce = useCalm();
  const [step, setStep] = useState(0);
  const [cycle, setCycle] = useState(0);

  const running = inView && !paused && !reduce;
  useEffect(() => {
    if (!running) return;
    const wait = step === LAST ? 400 : AT[step + 1] - AT[step];
    const id = window.setTimeout(() => {
      if (step === LAST) {
        // Start again: the picture fades out, then comes back fresh at the start.
        setCycle((c) => c + 1);
        setStep(0);
      } else setStep(step + 1);
    }, wait);
    return () => window.clearTimeout(id);
  }, [running, step]);

  // Reduced motion: show the end state instead of the start. The last step only fades the picture out.
  const s = reduce ? STILL : step;
  const d = s === LAST ? LAST - 1 : s;
  const rows: Row[] =
    d >= 1
      ? [
          {
            id: "dana",
            name: "Dana Lee",
            hue: "gold",
            subject: "Proposal for next quarter",
            status: d >= 3 ? "lead" : d >= 2 ? "sent" : "draft",
            when: d >= 3 ? "Locked for you" : d >= 2 ? "Sent just now" : "Logged just now",
          },
          ...OLDER.slice(0, 3),
        ]
      : OLDER;
  const points = d >= 4 ? 44 : d >= 2 ? 42 : 41;
  const streak = d >= 2 ? 7 : 6;
  const people = league(d);
  const toast = d >= 3 && d < 6;
  const pop = d === 2 ? "+1" : d === 4 ? "+2" : null;
  // The numbers strip, like the top of the home page: 11 sent and 4 to leads before the new email.
  const sent = d >= 2 ? 12 : 11;
  const toLeads = d >= 3 ? 5 : 4;
  const t = reduce ? { duration: 0 } : undefined;

  return (
    <div ref={ref} className="ld-mock">
      <p className="sr-only">
        An example of the app: you log an email to Dana Lee from the lead list and mark it sent, you earn
        points, Dana is locked so nobody else on the team emails her, your streak reaches 7 days and you
        move up to second place in this week&apos;s league.
      </p>
      <motion.div
        key={cycle}
        className="ld-mock-in"
        aria-hidden="true"
        initial={cycle === 0 ? false : { opacity: 0 }}
        animate={{ opacity: s === LAST ? 0 : 1 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      >
        <aside className="ld-mock-side">
          <BrandMark />
          <span className="ld-mock-nav ld-on">
            <ResultsIcon />
          </span>
          <span className="ld-mock-nav">
            <LeadsIcon />
          </span>
          <span className="ld-mock-nav">
            <InsightsIcon />
          </span>
          <span className="ld-mock-nav">
            <LeaderboardIcon />
          </span>
          <span className="ld-mock-nav">
            <TeamIcon />
          </span>
        </aside>

        <div className="ld-mock-main">
          <div className="ld-mock-top">
            <b className="ld-mock-h">Your emails</b>
            <span className="ld-mock-chips">
              <span className={`ld-chip ld-chip-streak${streak === 7 && !reduce ? " ld-bump" : ""}`} key={`streak-${streak}`}>
                <FlameIcon size={16} />
                <span className="ld-num">{streak}</span>
                <span className="ld-chip-unit">day streak</span>
              </span>
              <span className="ld-chip ld-chip-points">
                <StarIcon size={16} />
                <span className="ld-num">{points}</span>
                <span className="ld-chip-unit">points</span>
                <AnimatePresence>
                  {pop && (
                    <motion.span
                      key={pop}
                      className="ld-pop"
                      initial={{ opacity: 0, y: 6, scale: 0.8 }}
                      animate={{ opacity: [0, 1, 1, 0], y: [6, -10, -16, -24], scale: [0.8, 1.05, 1, 1] }}
                      transition={{ duration: 1.1, ease: "easeOut", times: [0, 0.25, 0.7, 1] }}
                    >
                      {pop}
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
            </span>
          </div>

          <div className="ld-mock-stats">
            <span>
              <span className="ld-stat-l">Sent this week</span>
              <b className={`ld-num${d >= 2 && !reduce ? " ld-tick" : ""}`} key={`s-${sent}`}>
                {sent}
              </b>
            </span>
            <span>
              <span className="ld-stat-l">To leads</span>
              <b className={`ld-num${d >= 3 && !reduce ? " ld-tick" : ""}`} key={`l-${toLeads}`}>
                {toLeads}
              </b>
            </span>
            <span>
              <span className="ld-stat-l">Follow-ups due</span>
              <b className="ld-num">2</b>
            </span>
          </div>

          <div className="ld-mock-grid">
            <div className="ld-mock-card">
              <div className="ld-mock-card-h">
                <span>Latest emails</span>
              </div>
              <ul className="ld-rows">
                <AnimatePresence initial={false} mode="popLayout">
                  {rows.map((r) => (
                    <motion.li
                      key={r.id}
                      layout={!reduce}
                      className="ld-row"
                      initial={{ opacity: 0, y: -14 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, transition: { duration: 0.2 } }}
                      transition={t ?? { duration: 0.45, ease: EASE }}
                    >
                      <Avatar name={r.name} hue={r.hue} size={30} />
                      <span className="ld-row-text">
                        <b>{r.name}</b>
                        <span>{r.subject}</span>
                      </span>
                      <span className="ld-row-status">
                        <span className="ld-tag-wrap">
                          {r.status === "lead" && r.id === "dana" && !reduce && (
                            <motion.span
                              className="ld-pulse"
                              initial={{ opacity: 0.5, scale: 1 }}
                              animate={{ opacity: 0, scale: 1.3 }}
                              transition={{ duration: 0.9, ease: "easeOut" }}
                            />
                          )}
                          <StatusTag status={r.status} />
                        </span>
                        <span className="ld-row-when">{r.when}</span>
                      </span>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </div>

            <div className="ld-mock-card">
              <div className="ld-mock-card-h">
                <span>Silver league</span>
                <span className="ld-faint">This week</span>
              </div>
              <LayoutGroup>
                <ol className="ld-league">
                  {people.map((p, i) => (
                    <motion.li key={p.id} layout={!reduce} transition={t ?? { duration: 0.55, ease: EASE }} className={`ld-lrow${p.me ? " ld-me" : ""}`}>
                      <Place n={i + 1} />
                      <Avatar name={p.name === "You" ? "Y" : p.name} hue={p.hue} size={24} />
                      <span className="ld-lname">{p.name}</span>
                      <span className="ld-num ld-lpts">{p.points}</span>
                    </motion.li>
                  ))}
                </ol>
              </LayoutGroup>
            </div>
          </div>
        </div>

        <AnimatePresence>
          {toast && (
            <motion.div
              key="toast"
              className="ld-toast"
              initial={reduce ? false : { opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, transition: { duration: 0.2 } }}
              transition={{ duration: 0.4, ease: EASE }}
            >
              <LeadDoneIcon size={22} />
              <span className="ld-toast-text">
                <b>Dana Lee is contacted</b>
                <span>Locked for you, so nobody else on the team emails her</span>
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
