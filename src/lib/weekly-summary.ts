import { money } from "./deals";
import { appUrl, type SlackMessage } from "./slack";

export type WeeklySummary = {
  from: Date;
  to: Date;
  timeZone: string;
  activities: number;
  replies: number;
  meetings: number;
  reachedMeeting: number;
  won: { count: number; value: number };
  people: { name: string; activities: number; meetings: number }[];
  goal: { met: number; of: number } | null;
  campaigns: { name: string; line: string }[];
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

export function buildWeeklyMessage(
  s: WeeklySummary,
  base: string = appUrl(),
): SlackMessage {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: s.timeZone,
    day: "numeric",
    month: "short",
  });
  const range = `${fmt.format(s.from)} to ${fmt.format(new Date(s.to.getTime() - 1))}`;
  const title = `Last week · ${range}`;
  const lines = [
    `*${plural(s.activities, "activity", "activities")}* (emails sent and touchpoints logged)`,
    `*${plural(s.replies, "reply", "replies")}* marked`,
    `*${plural(s.meetings, "meeting")}* logged${s.reachedMeeting > 0 ? ` · ${plural(s.reachedMeeting, "lead")} moved to Meeting` : ""}`,
    `*Deals won:* ${s.won.count}${s.won.count > 0 ? ` (${money(s.won.value)})` : ""}`,
  ];
  if (s.goal)
    lines.push(
      `*Goals:* ${s.goal.met} of ${plural(s.goal.of, "person", "people")} met their weekly target`,
    );
  const blocks: SlackMessage["blocks"] = [
    { type: "header", text: { type: "plain_text", text: title, emoji: false } },
    { type: "section", text: { type: "mrkdwn", text: lines.join("\n") } },
  ];
  const top = s.people.filter((p) => p.activities > 0).slice(0, 5);
  if (top.length > 0) {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: [
          "*Most active*",
          ...top.map(
            (p, i) =>
              `${i + 1}. ${esc(p.name.slice(0, 40))} — ${plural(p.activities, "activity", "activities")}${p.meetings ? `, ${plural(p.meetings, "meeting")}` : ""}`,
          ),
        ].join("\n"),
      },
    });
  }
  if (s.campaigns.length > 0) {
    blocks.push({
      type: "section",
      text: {
        type: "mrkdwn",
        text: [
          "*Campaigns*",
          ...s.campaigns
            .slice(0, 5)
            .map((c) => `• ${esc(c.name.slice(0, 50))}: ${esc(c.line)}`),
        ]
          .join("\n")
          .slice(0, 2900),
      },
    });
  }
  blocks.push({
    type: "context",
    elements: [
      {
        type: "mrkdwn",
        text: base
          ? `Sent by OxynCRM · <${base}/insights|Open insights>`
          : "Sent by OxynCRM",
      },
    ],
  });
  return {
    blocks,
    text: `${title}: ${plural(s.activities, "activity", "activities")}, ${plural(s.replies, "reply", "replies")}, ${plural(s.meetings, "meeting")}, ${s.won.count} won`,
  };
}
