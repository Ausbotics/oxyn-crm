import { and, eq } from "drizzle-orm";
import { type Db } from "@/db";
import { emails, links } from "@/db/schema";
import type { OldLinkForwarding, OldLinkTarget } from "../../contracts/email";

/**
 * Old links in emails sent before links stopped being counted. They only forward to the saved
 * address: nothing is written, no visit is counted.
 */
export class DrizzleEmailTracking implements OldLinkForwarding {
  constructor(private readonly db: Db) {}

  async findLink(token: string, position: number): Promise<OldLinkTarget | null> {
    const [row] = await this.db
      .select({ url: links.url })
      .from(emails)
      .innerJoin(links, eq(links.emailId, emails.id))
      .where(and(eq(emails.token, token), eq(links.position, position)))
      .limit(1);
    return row ?? null;
  }
}
