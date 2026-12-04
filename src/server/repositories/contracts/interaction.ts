import type { InteractionChannel, InteractionRecord } from "@/lib/interactions";

/** Touchpoints on leads. Every method takes the organization id and only touches that organization's leads. */
export interface InteractionRepository {
  /** False when the lead isn't in this organization. */
  add(orgId: string, input: { leadId: string; userId: string; channel: InteractionChannel; note: string; happenedAt: Date }): Promise<boolean>;
  /** Newest first. */
  list(orgId: string, leadId: string, limit: number): Promise<InteractionRecord[]>;
}
