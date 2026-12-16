/** An agent (MCP client) a person connected to one organization through the consent screen. */
export type ConnectedAgent = {
  consentId: string;
  clientId: string;
  name: string | null;
  orgId: string | null;
  orgName: string | null;
  connectedAt: Date | null;
};

export interface AgentConnectionRepository {
  listForUser(userId: string): Promise<ConnectedAgent[]>;
  /** Removes the consent and every token issued under it. Null when it isn't this person's. */
  disconnect(userId: string, consentId: string): Promise<{ clientId: string; orgId: string | null; name: string | null } | null>;
  /** Whether this person still has this agent connected to this organization. */
  isConnected(userId: string, clientId: string, orgId: string): Promise<boolean>;
}
