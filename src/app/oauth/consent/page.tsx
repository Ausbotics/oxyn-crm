import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import { AuthFrame, AuthHead } from "@/components/AuthFrame";
import { ConsentButtons } from "@/components/oauth/ConsentButtons";
import { getViewer, membershipsOf } from "@/lib/auth";
import { getAuth } from "@/server/auth/auth";
import { switchConsentOrg } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Connect an agent · OxynCRM" };

type SP = Promise<Record<string, string | string[] | undefined>>;

const ROLE_WORD = { owner: "an owner", admin: "an admin", member: "a member" } as const;

/** Only the parameters Better Auth signed, in their original order, so the signature can be checked. */
function signedQuery(sp: Record<string, string | string[] | undefined>): URLSearchParams {
  const all = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) for (const one of Array.isArray(v) ? v : v === undefined ? [] : [v]) all.append(k, one);
  const signed = new Set(["sig", "ba_param", ...all.getAll("ba_param")]);
  return new URLSearchParams([...all].filter(([k]) => signed.has(k)));
}

function Problem({ children }: { children: React.ReactNode }) {
  return (
    <AuthFrame>
      <AuthHead title="This link can't be used">{children}</AuthHead>
    </AuthFrame>
  );
}

/**
 * The consent screen for "connect an agent" (MCP OAuth, src/server/auth/mcp-oauth.ts). Better Auth sends the person
 * here after sign-in with a signed copy of the agent's request. Approving gives that agent their access in the
 * organization shown, until they disconnect it.
 */
export default async function ConsentPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const query = signedQuery(sp);
  const auth = await getAuth();
  const { secret } = await auth.$context;
  if (!query.get("sig") || !(await verifyOAuthQueryParams(query.toString(), secret).catch(() => false))) {
    return <Problem>This request expired or was changed. Go back to your agent and connect again.</Problem>;
  }

  const viewer = await getViewer();
  if (!viewer) redirect(`/login?${query}`);

  const clientId = query.get("client_id") ?? "";
  const client = await auth.api
    .getOAuthClientPublic({ query: { client_id: clientId }, headers: await headers() })
    .catch(() => null);
  if (!client) return <Problem>OxynCRM doesn&apos;t recognize this agent. Go back to your agent and connect again.</Problem>;

  const orgs = (await membershipsOf(viewer.id)).filter((m) => !m.suspended && !m.paused);
  const current = orgs.find((o) => o.orgId === viewer.orgId);
  if (viewer.impersonatedBy) return <Problem>Stop viewing as someone else to connect an agent.</Problem>;
  if (!current) return <Problem>You aren&apos;t in an organization yet. Join or start one, then connect again.</Problem>;

  // Client details come from whoever registered the agent: shown as plain text only, never as links or images.
  const name = (typeof client.client_name === "string" && client.client_name.trim().slice(0, 60)) || "An agent";
  const back = `/oauth/consent?${query}`;

  return (
    <AuthFrame>
      <AuthHead title={`Connect ${name} to OxynCRM`}>
        It acts as you, with your access as {ROLE_WORD[current.role]}.
      </AuthHead>
      <div className="stack-sm">
        <dl className="consent-facts">
          <div>
            <dt>Signed in as</dt>
            <dd>{viewer.email}</dd>
          </div>
          <div>
            <dt>Organization</dt>
            <dd>
              {orgs.length > 1 ? (
                <form action={switchConsentOrg} className="consent-org">
                  <input type="hidden" name="back" value={back} />
                  <select name="org" className="input" defaultValue={current.orgId} aria-label="Organization">
                    {orgs.map((o) => (
                      <option key={o.orgId} value={o.orgId}>
                        {o.name}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="btn btn-quiet">
                    Switch
                  </button>
                </form>
              ) : (
                current.name
              )}
            </dd>
          </div>
        </dl>
        <p className="hint">
          It can read and change leads, companies, emails, follow-ups, templates and campaigns in {current.name}. Only connect
          agents you set up yourself.
        </p>
        <ConsentButtons />
      </div>
    </AuthFrame>
  );
}
