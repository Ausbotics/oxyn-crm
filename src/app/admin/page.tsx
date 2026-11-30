import Link from "next/link";
import { When } from "@/components/When";
import { PageHead, Stat, Stats } from "@/components/ui";
import { AdminGuide } from "@/components/tour/PageGuides";
import { requireSuperAdmin } from "@/lib/auth";
import { seenGuide } from "@/lib/tours/seen";
import { service } from "@/server/services/base";
import { PlatformService } from "@/server/services/platform.service";

const n = (x: number) => x.toLocaleString("en-US");

export default async function AdminHome() {
  const me = await requireSuperAdmin();
  const { totals, recentUsers, recentOrgs } = await (await service(PlatformService)).overview({ id: me.id, name: me.name });
  const guideSeen = await seenGuide(me.id, "admin");
  return (
    <>
      <PageHead title="Platform overview" sub="Every organization on OxynCRM, added together.">
        <AdminGuide seen={guideSeen} page="home" />
      </PageHead>
      <Stats cols={5} label="Platform totals" tour="admin-stats">
        <Stat label="Organizations" value={n(totals.organizations)} />
        <Stat label="People" value={n(totals.users)} />
        <Stat label="Emails sent" value={n(totals.emails)} />
        <Stat label="Leads" value={n(totals.leads)} />
        <Stat label="Leads contacted" value={n(totals.leadsContacted)} />
      </Stats>
      <div className="adm-grid">
        <section className="card" aria-labelledby="new-orgs" data-tour="admin-orgs">
          <div className="card-head">
            <h2 id="new-orgs">Newest organizations</h2>
            <Link href="/admin/organizations" className="btn btn-sm btn-quiet">
              See all
            </Link>
          </div>
          <ul className="adm-list">
            {recentOrgs.map((o) => (
              <li key={o.id}>
                <div className="who">
                  <b>
                    {o.name} {o.suspendedAt && <span className="pill pill-paused">Paused</span>}
                  </b>
                  <span>
                    {o.memberCount} {o.memberCount === 1 ? "person" : "people"} · {o.ownerEmail ?? "no owner"}
                  </span>
                </div>
                <span className="adm-when">
                  <When at={o.createdAt.toISOString()} />
                </span>
              </li>
            ))}
            {recentOrgs.length === 0 && <li className="adm-muted">No organizations yet.</li>}
          </ul>
        </section>
        <section className="card" aria-labelledby="new-people" data-tour="admin-people">
          <div className="card-head">
            <h2 id="new-people">Recent sign-ups</h2>
            <Link href="/admin/users" className="btn btn-sm btn-quiet">
              See all
            </Link>
          </div>
          <ul className="adm-list">
            {recentUsers.map((u) => (
              <li key={u.id}>
                <div className="who">
                  <b>
                    {u.name} {u.platformRole === "superadmin" && <span className="pill pill-admin">Platform admin</span>}
                  </b>
                  <span>
                    {u.email} · {u.orgCount} {u.orgCount === 1 ? "organization" : "organizations"}
                  </span>
                </div>
                <span className="adm-when">
                  <When at={u.createdAt.toISOString()} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
