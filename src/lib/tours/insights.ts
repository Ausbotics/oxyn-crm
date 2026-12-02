import type { TourStep } from "@/components/tour/types";
import { closeShare, openShare } from "./helpers";

export type InsightsFlags = {
  /** Owner or admin looking at a team with more than one person (the "Showing" picker is on screen). */
  team: boolean;
  /** Looking at the whole team added together. */
  everyone: boolean;
  /** No emails sent in the last 30 days. */
  empty: boolean;
  /** Owner or admin: the Share button is on screen (members can't share the team report). */
  share: boolean;
};

export function insightsOverview(f: InsightsFlags): TourStep[] {
  const shareStep: TourStep[] = f.share ? [{ anchor: "insights-share", title: "Share this report", description: f.empty ? "Later, you can send this report as a look-only link or to a teammate." : "Send it as a look-only link, or to a teammate.", side: "bottom" }] : [];
  if (f.empty) {
    return [
      { anchor: "insights-empty", title: "Nothing to show yet", description: "Insights fill in once you mark emails as sent. Log one, send it from Gmail, press <b>I've sent it</b>, and come back.", side: "top" },
      ...(f.team ? [{ anchor: "insights-people", title: "Look at someone else", description: "As an admin you can switch between teammates, or look at everyone added together.", side: "bottom" as const }] : []),
      ...shareStep,
    ];
  }
  return [
    ...(f.team ? [{ anchor: "insights-people", title: "Whose numbers", description: "Choose a teammate, or <b>Everyone</b> for the whole team added together. Members only ever see their own.", side: "bottom" as const }] : []),
    { anchor: "insights-stats", title: "The last 30 days in numbers", description: "Emails sent, how many went to leads from the shared list, and how many were follow-ups.", side: "bottom" },
    { anchor: "insights-trend", title: "Emails sent each day", description: "Each bar is a day. Point at a bar for the number.", side: "top" },
    { anchor: "insights-busy", title: "When you send", description: "The darker the square, the more emails were sent at that time of the week.", side: "top" },
    ...(f.everyone ? [{ anchor: "insights-team", title: "Person by person", description: "How many emails each teammate sent, side by side.", side: "top" as const }] : []),
    ...shareStep,
  ];
}

/** Task: read the numbers. */
export function readInsightsGuide(f: InsightsFlags): TourStep[] {
  return [
    { anchor: "insights-stats", title: "Emails sent", description: "Every email marked as sent in the last 30 days. <b>To leads</b> are the ones written to someone from the shared lead list. <b>Follow-ups</b> are second, third or later emails to the same person.", side: "bottom" },
    { anchor: "insights-trend", title: "Day by day", description: "Taller bars are busier days. Gaps show days nothing was sent.", side: "top" },
    ...(f.empty ? [] : [{ anchor: "insights-busy", title: "Your sending habits", description: "See which days and hours you usually send, and keep a steady rhythm.", side: "top" as const }]),
  ];
}

/** Task (admins): look at a teammate or everyone. */
export function teamInsightsGuide(): TourStep[] {
  return [
    { anchor: "insights-people", title: "Choose whose insights", description: "Press a name to see only that person's numbers. Press <b>Everyone</b> to add the whole team together.", side: "bottom" },
    { anchor: "insights-team", title: "Person by person", description: "With <b>Everyone</b> chosen, a table at the bottom compares teammates.", side: "top" },
  ];
}

/** Task: share this report. */
export function shareReportGuide(): TourStep[] {
  return [
    { anchor: "insights-share", title: "Open the share panel", description: "Press <b>Share this report</b>. Nothing is shared until you choose.", side: "bottom", prepare: () => closeShare("insights-share") },
    { anchor: "share-panel", title: "Link or teammate", description: "<b>Copy public link</b> makes a look-only link anyone can open, which you can set to run out. <b>Send to teammate</b> adds it to their Shared page. <b>Stop sharing</b> turns a link off.", side: "left", prepare: () => openShare("insights-share") },
  ];
}
