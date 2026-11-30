import Link from "next/link";
import { activityTone, describeActivity } from "@/components/team/activity";
import { When } from "@/components/When";
import { Empty, PageHead } from "@/components/ui";
import { requireSuperAdmin } from "@/lib/auth";
import { service } from "@/server/services/base";
import { PlatformService } from "@/server/services/platform.service";

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminActivity({ searchParams }: { searchParams: SP }) {
  const me = await requireSuperAdmin();
  const sp = await searchParams;
  const page = Number(typeof sp.page === "string" ? sp.page : 1) || 1;
  const { rows } = await (await service(PlatformService)).activity({ id: me.id, name: me.name }, { page });
  return (
    <>
      <PageHead title="Activity" sub="Everything recorded across the platform, newest first." />
      <section className="card">
        {rows.length === 0 ? (
          <Empty small title="Nothing yet">Sign-ups, team changes and admin actions show up here.</Empty>
        ) : (
          <ul className="timeline activity-list">
            {rows.map((e) => (
              <li key={e.id} className="tl-item">
                <span className={`tl-dot act-${activityTone(e.action)}`} aria-hidden="true" />
                <div className="tl-main">
                  <b>{describeActivity(e)}</b>
                  <span>{e.orgName ?? (e.orgId ? "A deleted organization" : "Platform")}</span>
                </div>
                <span className="activity-when">
                  <When at={e.createdAt.toISOString()} />
                </span>
              </li>
            ))}
          </ul>
        )}
        <div className="adm-pager">
          {page > 1 && (
            <Link className="btn btn-sm" href={`/admin/activity?page=${page - 1}`}>
              Newer
            </Link>
          )}
          {rows.length === 50 && (
            <Link className="btn btn-sm" href={`/admin/activity?page=${page + 1}`}>
              Older
            </Link>
          )}
        </div>
      </section>
    </>
  );
}
