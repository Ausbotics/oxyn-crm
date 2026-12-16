import { CopyTextButton } from "@/components/Copy";
import { UpgradeNote } from "@/components/ui";

/** How to point an agent (Claude Code, Claude, any MCP client) at OxynCRM. It signs in through OxynCRM's consent screen. */
export function ConnectAgent({ url, allowed, upgrade, manager }: { url: string; allowed: boolean; upgrade: string; manager: boolean }) {
  const command = `claude mcp add --transport http oxyncrm ${url}`;
  return (
    <section className="card">
      <div className="card-head">
        <h2>Connect an agent</h2>
      </div>
      <div className="card-pad stack-sm">
        {!allowed && <UpgradeNote manager={manager}>{upgrade}</UpgradeNote>}
        <div className="field">
          <label htmlFor="mcp-url">Server address</label>
          <div className="connect-row">
            <input id="mcp-url" className="input os-mono" readOnly value={url} />
            <CopyTextButton text={url} className="btn btn-quiet" />
          </div>
        </div>
        <dl className="connect-steps">
          <div>
            <dt>Claude Code</dt>
            <dd>
              <div className="connect-row">
                <code className="connect-code">{command}</code>
                <CopyTextButton text={command} className="btn btn-quiet btn-sm" />
              </div>
              Then run <code>/mcp</code> and choose Authenticate.
            </dd>
          </div>
          <div>
            <dt>Claude</dt>
            <dd>Settings → Connectors → Add custom connector, then paste the address.</dd>
          </div>
          <div>
            <dt>Other agents</dt>
            <dd>Add an MCP server with this address.</dd>
          </div>
        </dl>
        <p className="hint">You&apos;ll sign in and choose the organization. The agent gets your access, nothing more.</p>
      </div>
    </section>
  );
}
