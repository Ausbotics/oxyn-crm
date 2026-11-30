import type { TourStep } from "@/components/tour/types";
import { closeShare, openShare } from "./helpers";

export type LeaderboardFlags = {
  /** Nobody in the organization has sent an email yet. */
  fresh: boolean;
  /** Only one person on the team. */
  alone: boolean;
};

export function leaderboardOverview(f: LeaderboardFlags): TourStep[] {
  return [
    { anchor: "lb-periods", title: "Pick the race", description: "<b>Week</b>, <b>Month</b> or <b>All time</b>. The ranking and the leaders below count only that period.", side: "bottom" },
    ...(f.fresh
      ? [{ anchor: "lb-first", title: "No race yet", description: "Points start the moment someone marks an email as sent. The first one sent puts its sender at the top.", side: "top" as const }]
      : [
          { anchor: "lb-ranking", title: "The ranking", description: "Everyone on the team ordered by points. The top three get a medal. The arrows show who moved up or down compared with the period before.", side: "top" as const },
          { anchor: "lb-leaders", title: "The leaders", description: "Most emails sent, most leads contacted and the longest streak. Each one says what it counts.", side: "top" as const },
          { anchor: "lb-race", title: "The race over time", description: "How each person's points grew. Point at the chart to see the day.", side: "top" as const },
        ]),
    { anchor: "lb-how", title: "How points work", description: "Every email you mark sent earns 1 point. One to a lead from the shared list earns 2 more, so up to 3. Higher totals move you up through the leagues.", side: "left" },
    { anchor: "lb-pass", title: "Your next move", description: "Shows how many points you need to pass the person above you. <b>Take a lead quest</b> goes to the shared lead list for someone to write to.", side: "left" },
    { anchor: "lb-share", title: "Share the leaderboard", description: "Send it as a look-only link or to a teammate.", side: "left" },
  ];
}

/** Task: climb the board. */
export function climbGuide(): TourStep[] {
  return [
    { anchor: "lb-pass", title: "See what you need", description: "This card turns the gap to the next person into a number of emails to send.", side: "left" },
    { anchor: "lb-how", title: "Where points come from", description: "Each email you mark sent earns 1 point. Writing to a lead from the shared list earns 2 more, so leads are the fastest way up.", side: "left" },
    { anchor: "lb-pass", title: "Go and write", description: "<b>Take a lead quest</b> opens the lead list. Pick someone free and press <b>Email</b>.", side: "left" },
  ];
}

/** Task: share the leaderboard. */
export function shareBoardGuide(): TourStep[] {
  return [
    { anchor: "lb-share", title: "Open the share panel", description: "Press <b>Share the leaderboard</b>. Nothing is shared until you choose.", side: "left", prepare: () => closeShare("lb-share") },
    { anchor: "share-panel", title: "Link or teammate", description: "<b>Copy public link</b> makes a look-only link anyone can open. <b>Send to teammate</b> adds it to their Shared page. <b>Stop sharing</b> turns a link off.", side: "left", prepare: () => openShare("lb-share") },
  ];
}
