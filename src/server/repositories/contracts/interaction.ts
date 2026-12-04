import type { DueTouchpoint, InteractionChannel, InteractionRecord } from "@/lib/interactions";

/** Touchpoints on leads. Every method takes the organization id and only touches that organization's leads. */
export interface InteractionRepository {
  /** False when the lead isn't in this organization. */
  add(orgId: string, input: { leadId: string; userId: string; channel: InteractionChannel; note: string; happenedAt: Date; remindAt?: Date | null }): Promise<boolean>;
  /** Newest first. */
  list(orgId: string, leadId: string, limit: number): Promise<InteractionRecord[]>;
  /** This person's touchpoint reminders that have come due, longest overdue first. */
  dueReminders(orgId: string, userId: string, now: Date, limit: number): Promise<DueTouchpoint[]>;
  /** Finishes one of this person's own reminders. False when it isn't theirs or isn't there. */
  finishReminder(orgId: string, userId: string, id: string): Promise<boolean>;
  /** Pushes one of this person's own reminders back to `until`. */
  snoozeReminder(orgId: string, userId: string, id: string, until: Date): Promise<boolean>;
}
