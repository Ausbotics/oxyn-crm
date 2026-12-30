import { dayLabel } from "@/lib/todos";
import type { Mail } from "./resend";

type Item = { day: string; title: string };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const count = (n: number) => `${n} ${n === 1 ? "todo" : "todos"}`;

export function todoReminderMail(p: { to: string; name: string; orgName: string; today: string; items: Item[]; total: number; appUrl: string }): Mail {
  const groups = [
    { label: "Overdue", items: p.items.filter((i) => i.day < p.today), dated: true },
    { label: "Today", items: p.items.filter((i) => i.day === p.today), dated: false },
    { label: "Coming up", items: p.items.filter((i) => i.day > p.today), dated: true },
  ].filter((g) => g.items.length > 0);
  const more = p.total - p.items.length;
  const board = `${p.appUrl}/todos`;
  const settings = `${p.appUrl}/settings#todo-reminders`;
  const intro = `Hi ${p.name}, you have ${count(p.total)} still to do in ${p.orgName}.`;
  const when = (i: Item) => dayLabel(i.day, p.today);

  const text = [
    intro,
    ...groups.map((g) => [g.label, ...g.items.map((i) => `- ${i.title}${g.dated ? ` (${when(i)})` : ""}`)].join("\n")),
    ...(more > 0 ? [`And ${more} more.`] : []),
    `Open your board: ${board}`,
    `Change or turn off these reminders: ${settings}`,
  ].join("\n\n");

  const html = `<!doctype html><html lang="en"><body style="margin:0;padding:24px;background:#f4f4f4;font-family:Arial,Helvetica,sans-serif;color:#1c1c1c">
<div style="max-width:520px;margin:0 auto;padding:24px;background:#ffffff;border-radius:12px">
<p style="margin:0 0 16px;font-size:16px;line-height:1.5">${esc(intro)}</p>
${groups
  .map(
    (g) => `<h2 style="margin:20px 0 8px;font-size:15px">${g.label}</h2>
<ul style="margin:0;padding-left:20px;font-size:15px;line-height:1.6">${g.items
      .map((i) => `<li>${esc(i.title)}${g.dated ? ` <span style="color:#6a6a6a">(${esc(when(i))})</span>` : ""}</li>`)
      .join("")}</ul>`,
  )
  .join("\n")}
${more > 0 ? `<p style="margin:16px 0 0;font-size:15px">And ${more} more.</p>` : ""}
<p style="margin:24px 0 0"><a href="${esc(board)}" style="display:inline-block;padding:10px 18px;background:#2c5aa0;color:#ffffff;text-decoration:none;border-radius:8px;font-size:15px">Open your board</a></p>
<p style="margin:24px 0 0;font-size:13px;color:#6a6a6a"><a href="${esc(settings)}" style="color:#6a6a6a">Change or turn off these reminders</a></p>
</div></body></html>`;

  return { to: p.to, subject: `${count(p.total)} still to do`, html, text };
}
