import "server-only";
import type { Repositories } from "@/server/repositories";
import type { ConnectedAgent } from "@/server/repositories/contracts/agents";

/** Agents a person connected over MCP ("connect an agent", src/server/auth/mcp-oauth.ts), and taking them away. */
export class ConnectedAgentService {
  constructor(private readonly repos: Repositories) {}

  list(userId: string): Promise<ConnectedAgent[]> {
    return this.repos.agents.listForUser(userId);
  }

  /** Cuts the agent off at once: /api/mcp checks the connection on every call, and its tokens are deleted. */
  async disconnect(userId: string, consentId: string): Promise<boolean> {
    const gone = await this.repos.agents.disconnect(userId, consentId);
    if (!gone) return false;
    await this.repos.audit
      .record({
        orgId: gone.orgId,
        actorId: userId,
        action: "agent.disconnect",
        targetType: "user",
        targetId: userId,
        meta: { client: gone.clientId, name: gone.name },
      })
      .catch(() => undefined);
    return true;
  }
}
