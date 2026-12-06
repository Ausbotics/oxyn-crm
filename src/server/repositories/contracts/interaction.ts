import type {
  DueTouchpoint,
  InteractionChannel,
  InteractionRecord,
} from "@/lib/interactions";

export interface InteractionRepository {
  add(
    orgId: string,
    input: {
      leadId: string;
      userId: string;
      channel: InteractionChannel;
      note: string;
      happenedAt: Date;
      remindAt?: Date | null;
      requestId?: string | null;
    },
  ): Promise<boolean>;
  list(
    orgId: string,
    leadId: string,
    limit: number,
  ): Promise<InteractionRecord[]>;
  dueReminders(
    orgId: string,
    userId: string,
    now: Date,
    limit: number,
  ): Promise<DueTouchpoint[]>;
  finishReminder(orgId: string, userId: string, id: string): Promise<boolean>;
  snoozeReminder(
    orgId: string,
    userId: string,
    id: string,
    until: Date,
  ): Promise<boolean>;
}
