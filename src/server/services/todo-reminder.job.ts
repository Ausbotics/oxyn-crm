import "server-only";
import { logError } from "@/lib/log";
import { dayKeyIn } from "@/lib/org-time";
import { appUrl } from "@/lib/slack";
import { firstReminderAt, isStale, nextReminderAt } from "@/lib/todos";
import { emailIsSetUp, sendMail } from "@/server/email/resend";
import { todoReminderMail } from "@/server/email/todo-reminder";
import type { Repositories } from "@/server/repositories";
import type { DueReminder } from "@/server/repositories/contracts/todo";

const BATCH = 500;
const ITEMS_SHOWN = 50;
/** Stop starting new sends here; the route may run for 60 seconds. Anyone left is still due on the next run. */
const BUDGET_MS = 40_000;
/** Resend allows about two requests a second. */
const GAP_MS = 550;

export type TodoReminderResult = { emailSetUp: boolean; due: number; sent: number; scheduled: number; failed: number };

export class TodoReminderJob {
  constructor(private readonly repos: Repositories) {}

  async run(now: Date = new Date()): Promise<TodoReminderResult> {
    const out: TodoReminderResult = { emailSetUp: emailIsSetUp(), due: 0, sent: 0, scheduled: 0, failed: 0 };
    const url = appUrl();
    if (!out.emailSetUp) return out;
    if (!url) {
      logError("[oxyn] APP_URL is not set, so todo reminders can't link back to the app and were not sent");
      return { ...out, emailSetUp: false };
    }
    const started = Date.now();
    const due = await this.repos.todos.dueReminders(now, BATCH);
    out.due = due.length;
    for (const r of due) {
      if (Date.now() - started > BUDGET_MS) break;
      try {
        const result = await this.remind(r, now, url);
        if (result) out[result]++;
        if (result === "sent" || result === "failed") await new Promise((done) => setTimeout(done, GAP_MS));
      } catch (err) {
        out.failed++;
        logError("[oxyn] a todo reminder failed", err);
      }
    }
    return out;
  }

  private async remind(r: DueReminder, now: Date, url: string): Promise<"sent" | "scheduled" | "failed" | null> {
    const { todos } = this.repos;
    // Never scheduled, or long past due because nothing was pending then: start from the next morning.
    if (!r.nextAt || isStale(r.nextAt, now, r.unit)) {
      return (await todos.claimReminder(r.orgId, r.userId, r.nextAt, firstReminderAt(now, r, r.timezone))) ? "scheduled" : null;
    }
    const { rows, total } = await todos.pending(r.orgId, r.userId, ITEMS_SHOWN);
    if (total === 0) return null;
    // Claimed before sending, so two runs at once can't both email this person.
    const next = nextReminderAt(now, r, r.timezone);
    if (!(await todos.claimReminder(r.orgId, r.userId, r.nextAt, next))) return null;
    const sent = await sendMail(
      todoReminderMail({ to: r.email, name: r.name, orgName: r.orgName, today: dayKeyIn(now.getTime(), r.timezone), items: rows, total, appUrl: url }),
    );
    if (sent.status === "sent") {
      await todos.markReminderSent(r.orgId, r.userId, now);
      return "sent";
    }
    logError(`[oxyn] todo reminder not sent: ${sent.error}`);
    if (sent.status === "failed") await todos.releaseReminder(r.orgId, r.userId, next, r.nextAt);
    return "failed";
  }
}
