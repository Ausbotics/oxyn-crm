import { and, desc, eq, isNull } from "drizzle-orm";
import type { Db } from "@/db";
import { oauthAccessTokens, oauthClients, oauthConsents, oauthRefreshTokens, organizations } from "@/db/schema";
import type { AgentConnectionRepository, ConnectedAgent } from "../contracts/agents";

const sameOrg = (col: typeof oauthConsents.referenceId | typeof oauthRefreshTokens.referenceId | typeof oauthAccessTokens.referenceId, orgId: string | null) =>
  orgId === null ? isNull(col) : eq(col, orgId);

export class DrizzleAgentConnectionRepository implements AgentConnectionRepository {
  constructor(private readonly db: Db) {}

  async listForUser(userId: string): Promise<ConnectedAgent[]> {
    const rows = await this.db
      .select({
        consentId: oauthConsents.id,
        clientId: oauthConsents.clientId,
        name: oauthClients.name,
        orgId: oauthConsents.referenceId,
        orgName: organizations.name,
        connectedAt: oauthConsents.createdAt,
      })
      .from(oauthConsents)
      .innerJoin(oauthClients, eq(oauthClients.clientId, oauthConsents.clientId))
      .leftJoin(organizations, eq(organizations.id, oauthConsents.referenceId))
      .where(eq(oauthConsents.userId, userId))
      .orderBy(desc(oauthConsents.createdAt))
      .limit(100);
    return rows;
  }

  async disconnect(userId: string, consentId: string) {
    return this.db.transaction(async (tx) => {
      const [c] = await tx
        .select({ clientId: oauthConsents.clientId, orgId: oauthConsents.referenceId, name: oauthClients.name })
        .from(oauthConsents)
        .innerJoin(oauthClients, eq(oauthClients.clientId, oauthConsents.clientId))
        .where(and(eq(oauthConsents.id, consentId), eq(oauthConsents.userId, userId)))
        .limit(1);
      if (!c) return null;
      const mine = (t: typeof oauthRefreshTokens | typeof oauthAccessTokens) =>
        and(eq(t.userId, userId), eq(t.clientId, c.clientId), sameOrg(t.referenceId, c.orgId));
      await tx.delete(oauthAccessTokens).where(mine(oauthAccessTokens));
      await tx.delete(oauthRefreshTokens).where(mine(oauthRefreshTokens));
      await tx.delete(oauthConsents).where(eq(oauthConsents.id, consentId));
      return c;
    });
  }

  async isConnected(userId: string, clientId: string, orgId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: oauthConsents.id })
      .from(oauthConsents)
      .where(and(eq(oauthConsents.userId, userId), eq(oauthConsents.clientId, clientId), eq(oauthConsents.referenceId, orgId)))
      .limit(1);
    return Boolean(row);
  }
}
