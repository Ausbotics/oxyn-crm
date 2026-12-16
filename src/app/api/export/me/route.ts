import { getViewer } from "@/lib/auth";
import { logError } from "@/lib/log";
import { getRepositories } from "@/server/repositories";
import { limitAttempts } from "@/server/auth/rate-limit";

export const dynamic = "force-dynamic";

const plain = (text: string, status: number) =>
  new Response(text, { status, headers: { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" } });

/**
 * "Download my data": everything stored about the signed-in person, as JSON (GDPR Art. 15/20, DPDP s.11).
 * Open to every user on every plan — it's their own data. Tokens and password hashes are never included.
 */
export async function GET(req: Request) {
  if (req.headers.has("next-router-prefetch")) return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  const me = await getViewer();
  if (!me) return plain("Please sign in.", 401);
  if (!(await limitAttempts(`export-me|${me.id}`, { window: 60 * 60, max: 10 })).allowed) {
    return plain("You've downloaded your data a lot just now. Try again in an hour.", 429);
  }
  try {
    const repos = await getRepositories();
    const data = await repos.personalData.exportFor(me.id);
    await repos.audit
      .record({ orgId: null, actorId: me.id, action: "export.personal_data", targetType: "user", targetId: me.id })
      .catch((err) => logError("[oxyn] could not record the personal export", err));
    const day = new Date().toISOString().slice(0, 10);
    return new Response(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="oxyncrm-my-data-${day}.json"`,
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    logError("[oxyn] personal export failed", err);
    return plain("We couldn't put your data together just now. Please try again.", 500);
  }
}
