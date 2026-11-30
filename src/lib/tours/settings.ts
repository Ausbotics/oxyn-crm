import type { TourStep } from "@/components/tour/types";

/** Opens a settings tab by its name, the same way pressing the tab does. */
const tab = (id: string) => () => {
  window.location.hash = id;
};

export type SettingsFlags = {
  /** The viewer is an owner of this organization. */
  owner: boolean;
  /** The only owner: cannot leave. */
  onlyOwner: boolean;
};

export function settingsOverview(f: SettingsFlags): TourStep[] {
  return [
    { anchor: "settings-tabs", title: "Six sections", description: "Your details, what we tell you about, follow-ups and goals, how the app looks, help, and leaving this organization.", side: "bottom" },
    { anchor: "settings-profile", title: "Your details", description: "Change your name or email, and your password. Your name is how the team sees you on the leaderboard.", side: "top", prepare: tab("profile") },
    { anchor: "settings-notifications", title: "Notifications", description: "Switch each kind on or off: follow-up reminders, leads, team news and shares. Switches save as soon as you flip them.", side: "top", prepare: tab("notifications") },
    { anchor: "settings-follow-ups", title: "Follow-ups and goals", description: "Choose whether new emails get a follow-up reminder, and after how many days. Also set how many emails you aim to send each day.", side: "top", prepare: tab("follow-ups") },
    { anchor: "settings-appearance", title: "Light or dark", description: "Pick the look you like. It is remembered on this device.", side: "top", prepare: tab("appearance") },
    { anchor: "settings-help", title: "Bring the guides back", description: "Seen the page tours already? <b>Show page guides again</b> makes each one start again the next time you visit that page.", side: "top", prepare: tab("help") },
  ];
}

/** Task: turn notifications on or off. */
export function turnNotificationsGuide(): TourStep[] {
  return [
    { anchor: "settings-tabs", title: "Open Notifications", description: "Press the <b>Notifications</b> tab.", side: "bottom", prepare: tab("notifications") },
    { anchor: "settings-notifications", title: "Flip the switches", description: "A switch that is on means you hear about it. <b>Follow-up reminders</b> is when it is time to write again. <b>Leads</b> is news about the shared lead list. <b>Play a soft sound</b> is off until you turn it on. Each change saves by itself, and \"Saved\" appears at the top.", side: "top", prepare: tab("notifications") },
  ];
}

/** Task: set up follow-up reminders and a daily goal. */
export function followUpSettingsGuide(): TourStep[] {
  return [
    { anchor: "settings-follow-ups", title: "Follow-ups and goals", description: "<b>Remind me to follow up?</b> decides whether new emails get a reminder. If yes, choose after how many days. <b>Emails to send each day</b> is your daily goal on the home page.", side: "top", prepare: tab("follow-ups") },
    { anchor: "settings-follow-ups", title: "Save", description: "Press <b>Save settings</b> at the bottom to keep your choices. They apply to emails you log from now on. You can still change the reminder on any single email.", side: "top", prepare: tab("follow-ups") },
  ];
}

/** Task: show the page tours again. */
export function replayGuidesGuide(): TourStep[] {
  return [
    { anchor: "settings-help", title: "Show page guides again", description: "Press the button. Each page's short tour then starts again the next time you open that page. You can also open any tour yourself from the <b>Guide</b> button at the top of a page.", side: "top", prepare: tab("help") },
  ];
}

/** Task: change the look. */
export function appearanceGuide(): TourStep[] {
  return [
    { anchor: "settings-appearance", title: "Light or dark", description: "Choose the one that is easier on your eyes. It changes straight away and is remembered on this device.", side: "top", prepare: tab("appearance") },
  ];
}
