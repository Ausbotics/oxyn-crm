import { OrgActions } from "@/components/admin/OrgActions";
import { Pager, SearchBox } from "@/components/admin/Search";
import { When } from "@/components/When";
import { Empty, PageHead } from "@/components/ui";
import { AdminGuide } from "@/components/tour/PageGuides";
import { requireSuperAdmin } from "@/lib/auth";
import { service } from "@/server/services/base";
import { PlatformService } from "@/server/services/platform.service";

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminOrganizations({ searchParams }: { searchParams: SP }) {
  const me = await requireSuperAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const page = Number(typeof sp.page === "string" ? sp.page : 1) || 1;
  const r = await (await service(PlatformService)).organizations({ id: me.id, name: me.name }, { search: q, page });
  return (
    <>
      <PageHead title="Organizations" sub={`${r.total.toLocaleString("en-US")} in all. Pause one to stop its people using it; nothing is deleted.`}>
        <AdminGuide seen page="orgs" />
      </PageHead>
      <section className="card">
        <div className="card-head">
          <div data-tour="admin-search">
            <SearchBox q={q} placeholder="Search by name or short name" label="Search organizations" />
          </div>
        </div>
        {r.rows.length === 0 ? (
          <Empty small title={q ? "Nothing matches" : "No organizations yet"}>{q ? "Try a shorter word." : "They show up here when someone signs up."}</Empty>
        ) : (
          <div className="table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Organization</th>
                  <th className="r">People</th>
                  <th className="r">Emails</th>
                  <th className="r">Leads</th>
                  <th>Owner</th>
                  <th>Started</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {r.rows.map((o) => (
                  <tr key={o.id} className={o.suspendedAt ? "is-paused" : undefined}>
                    <td>
                      <div className="who">
                        <b>
                          {o.name} {o.suspendedAt && <span className="pill pill-paused">Paused</span>}
                        </b>
                        <span>{o.slug}</span>
                      </div>
                    </td>
                    <td className="r num" data-label="People">{o.memberCount}</td>
                    <td className="r num" data-label="Emails">{o.emailCount}</td>
                    <td className="r num" data-label="Leads">{o.leadCount}</td>
                    <td className="adm-email">{o.ownerEmail ?? "—"}</td>
                    <td className="num">
                      <When at={o.createdAt.toISOString()} />
                    </td>
                    <td>
                      <OrgActions id={o.id} name={o.name} suspended={Boolean(o.suspendedAt)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={r.page} pages={r.pages} q={q} base="/admin/organizations" />
      </section>
    </>
  );
}
