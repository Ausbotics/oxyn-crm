import { Pager, SearchBox } from "@/components/admin/Search";
import { UserActions } from "@/components/admin/UserActions";
import { When } from "@/components/When";
import { Empty, PageHead } from "@/components/ui";
import { AdminGuide } from "@/components/tour/PageGuides";
import { requireSuperAdmin } from "@/lib/auth";
import { service } from "@/server/services/base";
import { PlatformService } from "@/server/services/platform.service";

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function AdminUsers({ searchParams }: { searchParams: SP }) {
  const me = await requireSuperAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : "";
  const page = Number(typeof sp.page === "string" ? sp.page : 1) || 1;
  const r = await (await service(PlatformService)).users({ id: me.id, name: me.name }, { search: q, page });
  return (
    <>
      <PageHead title="People" sub={`${r.total.toLocaleString("en-US")} accounts. Blocking someone signs them out everywhere and stops them signing in.`}>
        <AdminGuide seen page="users" />
      </PageHead>
      <section className="card">
        <div className="card-head">
          <div data-tour="admin-search">
            <SearchBox q={q} placeholder="Search by name or email" label="Search people" />
          </div>
        </div>
        {r.rows.length === 0 ? (
          <Empty small title="Nothing matches">Try a shorter word.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Person</th>
                  <th className="r">Organizations</th>
                  <th>Joined</th>
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {r.rows.map((u) => (
                  <tr key={u.id} className={u.banned || !u.active ? "is-paused" : undefined}>
                    <td>
                      <div className="who">
                        <b>
                          {u.name} {u.platformRole === "superadmin" && <span className="pill pill-admin">Platform admin</span>}
                          {u.banned && <span className="pill pill-paused">Blocked</span>}
                          {!u.active && !u.banned && <span className="pill pill-paused">Paused</span>}
                        </b>
                        <span className="adm-email">{u.email}</span>
                      </div>
                    </td>
                    <td className="r num" data-label="Organizations">{u.orgCount}</td>
                    <td className="num">
                      <When at={u.createdAt.toISOString()} />
                    </td>
                    <td>
                      <UserActions id={u.id} name={u.name} banned={u.banned} role={u.platformRole} isMe={u.id === me.id} active={u.active} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pager page={r.page} pages={r.pages} q={q} base="/admin/users" />
      </section>
    </>
  );
}
