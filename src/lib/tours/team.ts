import type { TourStep } from "@/components/tour/types";

export type TeamFlags = {
  /** An owner (can make owners, change admins, delete the organization). Admins manage members only. */
  owner: boolean;
};

/** Goes to a Team tab by pressing its link, the same as the person would. */
const goTo = (id: "members" | "invitations" | "organization" | "activity") => () => {
  document.querySelector<HTMLAnchorElement>(`[data-tour="team-tab-${id}"]`)?.click();
};

export function teamOverview(f: TeamFlags): TourStep[] {
  return [
    { anchor: "team-tabs", title: "Four tabs", description: "<b>People</b> is your team. <b>Invites</b> adds someone new. <b>Organization</b> is your name, time zone and Slack. <b>Activity</b> is a log of team changes.", side: "bottom" },
    { anchor: "team-stats", title: "The team at a glance", description: "How many people, emails sent and leads contacted over the last 30 days.", side: "bottom", prepare: goTo("members") },
    { anchor: "team-members", title: "People", description: f.owner ? "Each person with how many emails they sent. As an owner you can manage everyone." : "Each person with how many emails they sent. As an admin you manage members. Owners and other admins are managed by an owner.", side: "top", prepare: goTo("members") },
    { anchor: "team-role", title: "Roles", description: f.owner ? "<b>Owner</b> can do everything. <b>Admin</b> also manages the team. <b>Member</b> sees their own emails and the team board. Change a role with the box on the person's line. Every organization keeps at least one owner." : "<b>Admin</b> also manages the team. <b>Member</b> sees their own emails and the team board. You can change members and admins from this box when it shows.", side: "left", prepare: goTo("members") },
    { anchor: "team-invite-btn", title: "Invite someone", description: "Opens the Invites tab. You get a link to send them yourself, because OxynCRM never emails anyone for you.", side: "left", prepare: goTo("members") },
    { anchor: "team-tab-organization", title: "Organization and Slack", description: "Set the organization's name and time zone, and paste a Slack link so a morning list of follow-ups lands in your team channel.", side: "bottom" },
    { anchor: "team-tab-activity", title: "Activity", description: "Who changed a role, invited, paused or removed someone, and when. Newest first.", side: "bottom" },
  ];
}

/** Task: invite a teammate. */
export function inviteGuide(f: TeamFlags): TourStep[] {
  return [
    { anchor: "team-invite-btn", title: "Go to Invites", description: "Press <b>Invite someone</b>, or the <b>Invites</b> tab.", side: "left", prepare: goTo("members") },
    { anchor: "invite-email", title: "Their email", description: "Type the address of the person you want to invite. It must look like a real address.", side: "right", prepare: goTo("invitations") },
    { anchor: "invite-role", title: "Choose how they join", description: f.owner ? "<b>Member</b> sees their own emails and the team board. <b>Admin</b> can also manage the team. <b>Owner</b> can do everything." : "<b>Member</b> sees their own emails and the team board. <b>Admin</b> can also manage the team. Only an owner can invite another owner.", side: "right", prepare: goTo("invitations") },
    { anchor: "invite-make", title: "Make the link", description: "Press <b>Make invite link</b>. You get a link to copy and send them yourself by email or chat. Nothing is sent for you.", side: "right", prepare: goTo("invitations") },
    { anchor: "invite-list", title: "Waiting to join", description: "Invites that have not been used are listed here. <b>Show link</b> shows it again, <b>New link</b> makes a fresh one if it ran out, and <b>Cancel</b> stops it. They show a count of days left.", side: "top", prepare: goTo("invitations") },
  ];
}

/** Task: change someone's role. */
export function changeRoleGuide(f: TeamFlags): TourStep[] {
  return [
    { anchor: "team-members", title: "Find the person", description: "Look for them in the list on the <b>People</b> tab.", side: "top", prepare: goTo("members") },
    { anchor: "team-role", title: "Use the role box", description: f.owner ? "Pick <b>Owner</b>, <b>Admin</b> or <b>Member</b>. It changes at once. You cannot remove the last owner, because every organization needs one." : "Pick <b>Admin</b> or <b>Member</b>. It changes at once. You can only change members, and only an owner can change admins or owners.", side: "left", prepare: goTo("members") },
    { anchor: "team-role-fixed", title: "No box?", description: "When a role shows as plain text, you cannot change it. That is true for yourself (if you are not an owner), for people above you, and for the only owner.", side: "left", prepare: goTo("members") },
  ];
}

/** Task: make a password reset link. */
export function resetLinkGuide(): TourStep[] {
  return [
    { anchor: "team-reset", title: "Make a password reset link", description: "Press <b>Make a password reset link</b> under the person's email. It is shown only for people you manage.", side: "bottom", prepare: goTo("members") },
    { anchor: "team-reset", title: "Send it yourself", description: "A box then shows the link with a <b>Copy link</b> button. Send it to them by chat or email. They open it and choose a new password. It works for 24 hours and signs them out of other devices. OxynCRM never emails it for you.", side: "bottom", prepare: goTo("members") },
  ];
}

/** Task: pause, turn back on, or remove someone. */
export function pauseGuide(): TourStep[] {
  return [
    { anchor: "team-actions", title: "On each person's line", description: "The buttons on the right of a person's line are what you can do with them.", side: "left", prepare: goTo("members") },
    { anchor: "team-pause", title: "Pause", description: "<b>Pause</b> stops that person using this organization until you press <b>Turn on</b>. Their emails stay, and their other organizations keep working. You press twice to confirm.", side: "left", prepare: goTo("members") },
    { anchor: "team-remove", title: "Remove", description: "<b>Remove</b> takes them out of this organization. Their emails stay with the organization. You press twice to confirm.", side: "left", prepare: goTo("members") },
    { anchor: "team-edit", title: "Edit their details", description: "The pencil changes their name or email, for example to fix a typo.", side: "left", prepare: goTo("members") },
  ];
}

/** Task: connect Slack. */
export function slackGuide(): TourStep[] {
  return [
    { anchor: "team-tab-organization", title: "Open the Organization tab", description: "Slack is set up here.", side: "bottom", prepare: goTo("organization") },
    { anchor: "org-slack", title: "Paste your Slack link", description: "In Slack, make a posting link for the channel you want (Slack calls it an <b>Incoming Webhook</b>). It starts with https://hooks.slack.com. Paste it here. Leave it empty to turn Slack off.", side: "right", prepare: goTo("organization") },
    { anchor: "org-form", title: "Save", description: "Press <b>Save changes</b> at the bottom of this card. Nothing is sent to Slack yet.", side: "top", prepare: goTo("organization") },
    { anchor: "org-slack-card", title: "Test it", description: "After saving, this card says <b>Connected</b>. Press <b>Send a test message</b> to check it reaches the right channel, or <b>Send today's list now</b> to post the follow-ups that are due. Every morning one message then lists them for the team.", side: "top", prepare: goTo("organization") },
  ];
}

/** Task: set the organization's name and time zone. */
export function orgSettingsGuide(): TourStep[] {
  return [
    { anchor: "org-name", title: "Name", description: "How the organization is shown to your team.", side: "right", prepare: goTo("organization") },
    { anchor: "org-tz", title: "Time zone", description: "Decides when \"today\" starts, for goals and the Slack morning list. Pick the one your team works in.", side: "right", prepare: goTo("organization") },
    { anchor: "org-form", title: "Save", description: "Press <b>Save changes</b>. A small \"Saved\" appears at the top of the card.", side: "top", prepare: goTo("organization") },
  ];
}

/** Task: read the activity log. */
export function activityGuide(): TourStep[] {
  return [
    { anchor: "team-tab-activity", title: "Open Activity", description: "A log of team changes, invites and settings.", side: "bottom", prepare: goTo("activity") },
    { anchor: "team-activity", title: "Newest first", description: "Each line says what happened and when. Use it to check who changed a role or removed someone.", side: "top", prepare: goTo("activity") },
  ];
}
