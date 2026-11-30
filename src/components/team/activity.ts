/** Activity-list entries, as one plain sentence each. Shared by the Team page and the platform console. */
export type ActivityLine = {
  id: number;
  action: string;
  actorName: string | null;
  orgName: string | null;
  meta: Record<string, unknown> | null;
  createdAt: Date;
};

const ROLE_WORD: Record<string, string> = { owner: "an owner", admin: "an admin", member: "a member" };
const SETTING_WORD: Record<string, string> = { name: "name", slug: "web address", timezone: "time zone", slackWebhookUrl: "Slack link", logo: "logo" };

const str = (v: unknown) => (typeof v === "string" && v ? v : "");

/** What the dot beside the line looks like: people (blue), invites (green), settings (grey), warnings (red). */
export function activityTone(action: string): "people" | "invite" | "settings" | "warn" {
  if (/delete|remove|suspend|ban|pause/.test(action) && !/unpause|unsuspend|unban/.test(action)) return "warn";
  if (action.startsWith("invite") || action === "member.join") return "invite";
  if (action.startsWith("member") || action.startsWith("user")) return "people";
  return "settings";
}

type Describe = (who: string, name: string, m: Record<string, unknown>) => string;

/** One sentence per recorded action. To describe a new action, add a line here. */
const DESCRIBERS: Record<string, Describe> = {
  "member.role": (who, name, m) => `${who} made ${name} ${ROLE_WORD[str(m.to)] ?? str(m.to)}`,
  "member.pause": (who, name) => `${who} paused ${name}`,
  "member.unpause": (who, name) => `${who} turned ${name} back on`,
  "member.reset_link": (who, name) => `${who} made a password reset link for ${name}`,
  "member.password_set": (_who, name) => `${name} chose a password from their invite link`,
  "member.remove": (who, name) => `${who} removed ${name} from the organization`,
  "member.edit": (who, name) => `${who} updated ${name}'s name or email`,
  "member.join": (_who, name, m) => `${name} joined as ${ROLE_WORD[str(m.role)] ?? "a member"}`,
  "invite.create": (who, _name, m) => `${who} invited ${str(m.email)} as ${ROLE_WORD[str(m.role)] ?? "a member"}`,
  "invite.cancel": (who, _name, m) => `${who} cancelled the invite for ${str(m.email)}`,
  "org.create": (who, _name, m) => `${who} created ${str(m.name) || "the organization"}`,
  "org.settings": (who, _name, m) => {
    const what = Object.keys(m).map((k) => SETTING_WORD[k] ?? k);
    return `${who} changed the ${what.length ? what.join(", ") : "settings"}`;
  },
  "org.suspend": (who, _name, m) => `${who} paused the organization ${str(m.name)}`.trim(),
  "org.unsuspend": (who, _name, m) => `${who} turned the organization ${str(m.name)} back on`.trim(),
  "org.delete": (who, _name, m) => `${who} deleted the organization ${str(m.name)}`.trim(),
  "slack.test": (who) => `${who} sent a test message to Slack`,
  "slack.send_today": (who) => `${who} sent today's follow-up list to Slack`,
  "platform.impersonate": (who, name) => `${who} opened the app as ${name}`,
  "user.ban": (who, name) => `${who} blocked ${name}`,
  "user.unban": (who, name) => `${who} unblocked ${name}`,
  "user.platform_role": (who, name, m) => `${who} made ${name} ${str(m.to) === "superadmin" ? "a platform admin" : "a normal user"}`,
  "user.delete": (who, name) => `${who} deleted the account of ${name}`,
};

export function describeActivity(e: ActivityLine): string {
  const who = e.actorName ?? "Someone";
  const m = e.meta ?? {};
  const describe = Object.prototype.hasOwnProperty.call(DESCRIBERS, e.action) ? DESCRIBERS[e.action] : undefined;
  if (describe) return describe(who, str(m.name) || "someone", m);
  // Something another part of the app recorded, like "lead.import": say it as words.
  const words = e.action.replace(/[._]/g, " ").trim();
  return `${who}: ${words}`;
}
