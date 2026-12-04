import { and, eq, isNotNull, isNull, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { emails } from "@/db/schema";
import type { EmailReplies } from "../../contracts/email";
import { ownedBy } from "./shared";

export class DrizzleReplies implements EmailReplies {
  constructor(private readonly db: Db) {}

  async markReplied(orgId: string, emailId: string, ownerId: string | null, at: Date): Promise<{ recipient: string } | null> {
    // Only a sent email can have a reply. The first mark is kept if it is marked twice.
    const [row] = await this.db
      .update(emails)
      .set({ repliedAt: sql`coalesce(${emails.repliedAt}, ${at.toISOString()}::timestamptz)` })
      .where(and(ownedBy(orgId, emailId, ownerId), isNotNull(emails.sentAt)))
      .returning({ recipient: emails.recipientEmail, root: sql<string>`coalesce(${emails.threadId}, ${emails.id})` });
    if (!row) return null;
    // The reply is what the reminders were for: end the ones still waiting anywhere in this chain.
    await this.db
      .update(emails)
      .set({ followUpDoneAt: at })
      .where(
        and(
          eq(emails.orgId, orgId),
          or(eq(emails.id, row.root), eq(emails.threadId, row.root)),
          isNotNull(emails.followUpAt),
          isNull(emails.followUpDoneAt),
        ),
      );
    return { recipient: row.recipient };
  }

  async clearReplied(orgId: string, emailId: string, ownerId: string | null): Promise<boolean> {
    const rows = await this.db
      .update(emails)
      .set({ repliedAt: null })
      .where(and(ownedBy(orgId, emailId, ownerId), isNotNull(emails.repliedAt)))
      .returning({ id: emails.id });
    return rows.length > 0;
  }
}
