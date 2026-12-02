import Link from "next/link";
import "@/components/share.css";
import { SharedActions } from "@/components/share/SharedActions";
import { CardHead, Empty, PageHead } from "@/components/ui";
import { When } from "@/components/When";
import { SharesGuide } from "@/components/tour/PageGuides";
import { requireUser } from "@/lib/auth";
import { seenGuide } from "@/lib/tours/seen";
import { iso } from "@/lib/format";
import type { ShareListItem } from "@/server/repositories/contracts/share";
import { ctxOf, service } from "@/server/services/base";
import { hrefFor, ShareService } from "@/server/services/share.service";

type SP = Promise<Record<string, string | string[] | undefined>>;

function state(s: ShareListItem) {
  if (s.revokedAt) return "Turned off";
  if (s.expiresAt && s.expiresAt.getTime() <= Date.now()) return "Ran out";
  return null;
}

export default async function SharesPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser();
  const sp = await searchParams;
  const tab = sp.tab === "with" ? "with" : "by";
  const guideSeen = await seenGuide(user.id, "shares");
  const shares = await service(ShareService);
  const ctx = ctxOf(user);
  const [mine, withMe] = await Promise.all([shares.listMine(ctx), shares.listWithMe(ctx)]);

  return (
    <main className="main">
      <PageHead title="Shared" sub="Links you've sent out, and things your teammates shared with you.">
        <SharesGuide seen={guideSeen} tab={tab} />
      </PageHead>
      <nav className="tabs shared-tabs" aria-label="Shared" data-tour="shares-tabs">
        <Link href="/shares" aria-current={tab === "by" ? "true" : undefined}>
          Shared by me ({mine.length})
        </Link>
        <Link href="/shares?tab=with" aria-current={tab === "with" ? "true" : undefined}>
          Shared with me ({withMe.length})
        </Link>
      </nav>

      {tab === "by" ? (
        <section className="card" aria-label="Shared by me" data-tour="shares-list">
          <CardHead title="Shared by me" aside="Newest first" />
          {mine.length === 0 ? (
            <Empty title="You haven't shared anything yet" small>
              Use the Share button on an email, the leaderboard or a lead to send it to a teammate or make a link.
            </Empty>
          ) : (
            <ul className="shared-list">
              {mine.map((s) => {
                const off = state(s);
                return (
                  <li key={s.id} className="shared-item" data-tour="shares-item">
                    <div className="shared-main">
                      <b className={off ? "shared-off" : undefined}>{s.targetLabel}</b>
                      <span className="shared-meta">
                        {s.recipientName ? `With ${s.recipientName}` : "Public link"} · Shared <When at={iso(s.createdAt)} />
                        {/* A link that is off says only that: no "Never runs out" next to "Turned off". */}
                        {s.token && off !== "Turned off" && <> · {s.expiresAt ? <>{off === "Ran out" ? "Ran out" : "Runs out"} <When at={iso(s.expiresAt)} /></> : "Never runs out"}</>}
                      </span>
                      <span className="shared-meta">
                        {s.token ? (
                          <>
                            Opened {s.views} {s.views === 1 ? "time" : "times"}
                            {s.lastViewedAt && <> · last <When at={iso(s.lastViewedAt)} /></>}
                          </>
                        ) : (
                          "Teammate notice sent"
                        )}
                        {off && !(off === "Ran out" && s.token) && ` · ${off}`}
                      </span>
                      {s.message && <span className="shared-msg">“{s.message}”</span>}
                    </div>
                    {off ? null : <SharedActions shareId={s.id} url={s.token ? `/share/${s.token}` : null} />}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : (
        <section className="card" aria-label="Shared with me" data-tour="shares-list">
          <CardHead title="Shared with me" aside="Newest first" />
          {withMe.length === 0 ? (
            <Empty title="Nothing shared with you yet" small>
              When a teammate shares an email, lead or report with you, it shows up here.
            </Empty>
          ) : (
            <ul className="shared-list">
              {withMe.map((s) => (
                <li key={s.id} className="shared-item" data-tour="shares-item">
                  <div className="shared-main">
                    <b>{s.targetLabel}</b>
                    <span className="shared-meta">
                      From {s.creatorName} · <When at={iso(s.createdAt)} />
                    </span>
                    {s.message && <span className="shared-msg">“{s.message}”</span>}
                  </div>
                  <Link className="btn btn-sm" href={hrefFor(s.kind, s.targetId)} data-tip="Open it">
                    Open
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </main>
  );
}
