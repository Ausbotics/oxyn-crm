import type { TourStep } from "@/components/tour/types";
import { closeDialogs } from "./helpers";

export type NotificationsFlags = { hasAny: boolean };

export function notificationsOverview(f: NotificationsFlags): TourStep[] {
  return [
    { anchor: "notes-filters", title: "Filter", description: "<b>All</b>, only <b>Unread</b>, or one kind at a time, like follow-ups, leads or team news.", side: "bottom" },
    { anchor: "notes-list", title: "Your notifications", description: f.hasAny ? "Newest first. Press one to go to what it is about. It is marked read when you open it." : "When a follow-up is due, or something happens with leads or your team, it shows up here.", side: "top" },
    ...(f.hasAny
      ? [{ anchor: "notes-acts", title: "Tidy up", description: "The tick marks one as read. The bin deletes it. This only affects your own list.", side: "left" as const }]
      : []),
    { anchor: "notes-markall", title: "Mark all as read", description: "Clears the dots on everything at once. It shows only when something is unread.", side: "bottom" },
  ];
}

/** Task: turn notifications on or off (the switches live in Settings). */
export function notificationSwitchesGuide(): TourStep[] {
  return [
    { title: "Choose what you hear about", description: "The switches are in <b>Settings</b>, under <b>Notifications</b>. Open Settings from your name at the bottom of the menu, then follow this guide there. You can start it again from the Guide button on Settings." },
  ];
}

/** Task: clear what you have read. */
export function catchUpGuide(): TourStep[] {
  return [
    { anchor: "notes-filters", title: "Show only what is new", description: "Press <b>Unread</b>.", side: "bottom", prepare: closeDialogs },
    { anchor: "notes-list", title: "Go through them", description: "Pressing a notification takes you to it and marks it read.", side: "top" },
    { anchor: "notes-markall", title: "Or clear them all", description: "<b>Mark all as read</b> clears every dot at once.", side: "bottom" },
  ];
}
