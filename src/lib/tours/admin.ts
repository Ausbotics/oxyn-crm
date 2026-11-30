import type { TourStep } from "@/components/tour/types";

export type AdminPage = "home" | "orgs" | "users";

export function adminOverview(): TourStep[] {
  return [
    { anchor: "admin-nav", title: "The platform console", description: "This is the control room for every organization. <b>Overview</b> is this page, <b>Organizations</b> and <b>People</b> are searchable lists, and <b>Activity</b> is everything recorded across the platform.", side: "bottom" },
    { anchor: "admin-stats", title: "Platform totals", description: "Organizations, people, emails sent and leads, all added together.", side: "bottom" },
    { anchor: "admin-orgs", title: "Newest organizations", description: "Who signed up lately, how many people they have and their owner. <b>See all</b> opens the full list.", side: "top" },
    { anchor: "admin-people", title: "Recent sign-ups", description: "The newest accounts and how many organizations each belongs to.", side: "top" },
  ];
}

export function orgsGuide(): TourStep[] {
  return [
    { anchor: "admin-search", title: "Find an organization", description: "Type part of its name or short name.", side: "bottom" },
    { anchor: "admin-org-acts", title: "What you can do", description: "<b>Pause</b> stops its people using it, and nothing is deleted. <b>Turn on</b> reverses it. <b>Open as owner</b> shows you the app as its owner would see it, with a bar at the top to go back. <b>Delete</b> removes it for good and asks you to confirm.", side: "left" },
  ];
}

export function usersGuide(): TourStep[] {
  return [
    { anchor: "admin-search", title: "Find someone", description: "Type part of a name or an email address.", side: "bottom" },
    { anchor: "admin-user-acts", title: "What you can do", description: "<b>Block</b> signs them out everywhere and stops them signing in. <b>View as</b> shows you the app as they see it. <b>Reset link</b> makes a password link you send yourself. <b>Delete</b> removes them and their emails, and asks you to confirm.", side: "left" },
  ];
}
