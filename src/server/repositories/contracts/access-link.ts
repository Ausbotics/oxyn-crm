import type { AccessLinkRecord } from "@/lib/access-links";

export interface AccessLinkRepository {
  /** Keep a link made for a lead. false when the lead isn't in the organization. */
  add(
    orgId: string,
    input: {
      id: string;
      leadId: string;
      person: string;
      url: string;
      createdBy: string;
      createdAt: Date;
      expiresAt: Date;
    },
  ): Promise<boolean>;
  list(orgId: string, leadId: string, limit: number): Promise<AccessLinkRecord[]>;
  find(orgId: string, id: string): Promise<AccessLinkRecord | null>;
  /** Mark a link revoked. false when it isn't in the organization or was already revoked. */
  markRevoked(orgId: string, id: string, userId: string, at: Date): Promise<boolean>;
}
