import type { TourStep } from "@/components/tour/types";

export type SharesFlags = { tab: "by" | "with" };

export function sharesOverview(f: SharesFlags): TourStep[] {
  return [
    { anchor: "shares-tabs", title: "Two lists", description: "<b>Shared by me</b> is what you sent out. <b>Shared with me</b> is what teammates sent you. The number is how many are in each.", side: "bottom" },
    { anchor: "shares-list", title: f.tab === "by" ? "What you shared" : "What teammates shared", description: f.tab === "by" ? "Newest first. Each line says who it went to, or that it is a public link, when it runs out and how many times it was opened." : "Newest first, with who sent it and their message. Press <b>Open</b> to look at it.", side: "top" },
    ...(f.tab === "by"
      ? [{ anchor: "shares-actions", title: "Copy or switch off", description: "<b>Copy link</b> puts the link on your clipboard. <b>Stop sharing</b> turns it off, and anyone using the link then sees that it is no longer available.", side: "left" as const }]
      : []),
    { anchor: "shares-tabs", title: "How to share something", description: "Use the <b>Share</b> button on an email, a lead, the leaderboard or a report. It is not done from this page.", side: "bottom" },
  ];
}

/** Task: stop sharing something. */
export function stopSharingGuide(): TourStep[] {
  return [
    { anchor: "shares-tabs", title: "Go to Shared by me", description: "Make sure this tab is chosen. Links you made are listed here.", side: "bottom" },
    { anchor: "shares-actions", title: "Press Stop sharing", description: "The link stops working straight away. If it went to a teammate, the button says <b>Take back</b> and removes it from their list. It cannot be undone, but you can share again.", side: "left" },
  ];
}
