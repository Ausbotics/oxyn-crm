import type { TourStep } from "@/components/tour/types";
import { closeDialogs, openTrackEmail } from "./helpers";

/** What the viewer is allowed to use on Home (the same values the page works out). */
export type HomeFlags = {
  /** Looking at their own results (not a teammate's). */
  self: boolean;
  /** Team admin or owner. */
  admin: boolean;
  /** The "Showing" picker is on screen (admin with teammates). */
  picker: boolean;
  /** There is at least one logged email. */
  hasEmails: boolean;
};

/** The pop-up form steps, shared by the Log guides. */
const trackForm = (): TourStep[] => [
  {
    anchor: "track-kind",
    title: "New email or follow-up",
    description:
      "Choose <b>New email</b> for someone you have not written to yet. Choose <b>Follow-up</b> to write again to someone you already emailed. We find your earlier email by their address and join the two together.",
    side: "right",
    prepare: openTrackEmail,
  },
  {
    anchor: "track-recipient",
    title: "Who it is for",
    description: "Type the address you are writing to in Gmail. This one is needed. If the person is on the shared lead list, we spot it and the email counts as a lead email.",
    side: "right",
    prepare: openTrackEmail,
  },
  {
    anchor: "track-notes",
    title: "Your notes",
    description:
      "Optional. The first line becomes the subject you see in your list. Add anything you want to remember for the follow-up.<br>Only you and your admin see these notes.",
    side: "right",
    prepare: openTrackEmail,
  },
  {
    anchor: "track-side",
    title: "What will be saved",
    description: "A preview of the subject, and the points this email earns once you mark it sent.",
    side: "left",
    prepare: openTrackEmail,
  },
  {
    anchor: "modal-foot",
    title: "Save it",
    description:
      "Press the button at the bottom when you are ready. You land on the email's page, where you press <b>I've sent it</b> once it has gone from Gmail. Nothing is sent from here, and <b>Cancel</b> saves nothing.",
    side: "top",
    prepare: openTrackEmail,
  },
];

export function homeOverview(f: HomeFlags): TourStep[] {
  return [
    ...(f.self
      ? [
          {
            anchor: "home-track",
            title: "Log an email",
            description:
              "Start here each time you write to someone from Gmail. Note who it is for, and once it is sent it counts for points and gets a follow-up reminder. OxynCRM never sends email for you.",
            side: "bottom" as const,
          },
        ]
      : []),
    ...(f.picker
      ? [
          {
            anchor: "home-people",
            title: "Look at a teammate's results",
            description: "As an admin you can switch to anyone on the team to see their emails. They only ever see their own.",
            side: "bottom" as const,
          },
        ]
      : []),
    {
      anchor: f.hasEmails ? "home-list" : "home-empty",
      title: "Your emails",
      description: f.hasEmails
        ? "Every email you log, newest first. Each line shows who it went to, whether it is sent, and the points it earned. Press a line to open that email."
        : "Your logged emails will appear here. Use <b>Log an email</b> to add the first one.",
      side: "top",
    },
    ...(f.hasEmails
      ? [
          {
            anchor: "home-filters",
            title: "Find an email",
            description:
              "Use the tabs to see only <b>Sent</b> or <b>Not sent yet</b> emails. Search by a person or a subject.",
            side: "bottom" as const,
          },
        ]
      : []),
    {
      anchor: "home-stats",
      title: "Your numbers",
      description: "Emails sent, how many went to leads from the shared list, and how many are not sent yet.",
      side: "bottom",
    },
    ...(f.self
      ? [
          {
            anchor: "home-followups",
            title: "Follow-ups due",
            description:
              "When it is time to write again, the person shows up here. Press <b>Follow up</b> to write the next email, <b>Snooze</b> to hear about it later, or <b>Done</b> if no follow-up is needed.",
            side: "left" as const,
          },
          {
            anchor: "home-race",
            title: "The team race",
            description: "You earn a point for every email you mark sent, and two more when it is to a lead from the shared list. This shows how you compare with your team this week.",
            side: "left" as const,
          },
          {
            anchor: "home-goals",
            title: "Goals and prizes",
            description: "Three small goals each day: log 3 emails, take 1 lead, and follow up on time. Your streak counts the days in a row you send an email. Prizes are collected as you reach milestones.",
            side: "left" as const,
          },
        ]
      : []),
  ];
}

/** Task: log the first email. */
export function logFirstEmailGuide(f: HomeFlags): TourStep[] {
  return [
    ...(f.self
      ? [
          {
            anchor: "home-track",
            title: "Press Log an email",
            description: "This opens a short form. Write your email in Gmail as usual, and use this form to note who it is for.",
            side: "bottom" as const,
            prepare: closeDialogs,
          },
        ]
      : [
          {
            title: "Go to your own results first",
            description: "You are looking at a teammate's results. Pick <b>You</b> at the top, then press <b>Log an email</b>.",
          },
        ]),
    ...trackForm(),
    {
      title: "What happens next",
      description:
        "Send the email from Gmail, then come back to its page and press <b>I've sent it</b>. That is when it counts, earns points and starts the follow-up reminder.",
      prepare: closeDialogs,
    },
  ];
}

/** Task: write again to someone. */
export function followUpGuide(f: HomeFlags): TourStep[] {
  return [
    ...(f.self
      ? [
          {
            anchor: "home-followups",
            title: "Where reminders show up",
            description:
              "People you should write to again appear here on the day. <b>Follow up</b> opens the form already filled in for that person. <b>Snooze</b> pushes the reminder back. <b>Done</b> clears it.",
            side: "left" as const,
            prepare: closeDialogs,
          },
        ]
      : []),
    {
      anchor: "track-kind",
      title: "Or start a follow-up yourself",
      description: "In the Log an email form, choose <b>Follow-up</b>. It is joined to your earlier email so you can see the whole conversation in one place.",
      side: "right",
      prepare: openTrackEmail,
    },
    {
      anchor: "track-recipient",
      title: "Type the same address",
      description: "We look up your last sent email to this person and show it under the buttons. If there is none, the form tells you it will be a new email.",
      side: "right",
      prepare: openTrackEmail,
    },
    {
      anchor: "modal-foot",
      title: "Save the follow-up",
      description: "Save it, send the follow-up from Gmail, then press <b>I've sent it</b> on its page. <b>Cancel</b> saves nothing.",
      side: "top",
      prepare: openTrackEmail,
    },
  ];
}

/** Task: find a particular email. */
export function findEmailGuide(): TourStep[] {
  return [
    {
      anchor: "home-filters",
      title: "Pick a tab",
      description: "<b>Sent</b> are the emails you marked as sent. <b>Not sent yet</b> are emails you logged but have not marked as sent.",
      side: "bottom",
      prepare: closeDialogs,
    },
    {
      anchor: "home-filters",
      title: "Or search",
      description: "Type part of a name, an email address or a subject, then press Enter. Clear the box to see everything again.",
      side: "bottom",
    },
    {
      anchor: "home-row",
      title: "Open one",
      description: "Press any line to see its details and notes, and to follow up or share it.",
      side: "top",
    },
  ];
}

/** Task (admins): see a teammate's emails. */
export function teammateGuide(): TourStep[] {
  return [
    {
      anchor: "home-people",
      title: "Choose a teammate",
      description: "Press a name to see that person's emails and numbers. You can only look; their points and goals stay theirs.",
      side: "bottom",
    },
    {
      anchor: "home-people",
      title: "Come back to yours",
      description: "Press <b>You</b> to return to your own results.",
      side: "bottom",
    },
  ];
}
