import type { TourStep } from "@/components/tour/types";

export function profileOverview(): TourStep[] {
  return [
    { anchor: "profile-hero", title: "You in this organization", description: "Your level, the league it belongs to and your points. Your points count in this organization only. If you belong to another one, it has its own.", side: "bottom" },
    { anchor: "profile-totals", title: "Your totals", description: "Points, emails sent, emails to leads and your streak: the number of days in a row you sent at least one email.", side: "bottom" },
    { anchor: "profile-prizes", title: "Your prizes", description: "A prize for every level. Won ones are in colour, the rest are waiting for you.", side: "top" },
    { anchor: "profile-stamps", title: "Stamps", description: "Little achievements, like your first email to a lead. Point at a stamp to see how to win it. Stamps still to win show how close you are.", side: "top" },
    { anchor: "profile-board", title: "The leaderboard", description: "See how you compare with your team.", side: "left" },
  ];
}

/** Task: find out how to level up. */
export function levelUpGuide(): TourStep[] {
  return [
    { anchor: "profile-hero", title: "Your level", description: "The bar shows how far you are to the next level. Every email you send earns a point, and two more when it is to a lead from the shared list.", side: "bottom" },
    { anchor: "profile-stamps", title: "Pick a stamp to chase", description: "Point at one you have not won. It says what to do, and how many you have so far.", side: "top" },
    { anchor: "profile-board", title: "Then see the team", description: "The leaderboard shows what you need to pass the next person.", side: "left" },
  ];
}
