import { disconnectAgent } from "@/app/agent-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { When } from "@/components/When";
import type { ConnectedAgent } from "@/server/repositories/contracts/agents";

/** Agents connected over MCP. Names come from whoever registered the agent, so they are shown as plain text. */
export function ConnectedAgents({ agents }: { agents: ConnectedAgent[] }) {
  return (
    <section className="card">
      <div className="card-head">
        <h2>Connected agents</h2>
      </div>
      {agents.length === 0 ? (
        <div className="card-pad quiet-note">No agents connected.</div>
      ) : (
        <ul className="agent-list">
          {agents.map((a) => (
            <li key={a.consentId} className="agent-row">
              <div className="agent-main">
                <b>{(a.name ?? "").trim().slice(0, 60) || "Unnamed agent"}</b>
                <span className="small muted">
                  {a.orgName ?? "Organization removed"} · <When at={a.connectedAt ? a.connectedAt.toISOString() : null} />
                </span>
              </div>
              <form action={disconnectAgent}>
                <input type="hidden" name="id" value={a.consentId} />
                <SubmitButton className="btn btn-quiet btn-sm" pendingText="Disconnecting…">
                  Disconnect
                </SubmitButton>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
