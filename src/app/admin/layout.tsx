import Link from "next/link";
import { logout } from "@/app/session-actions";
import { SubmitButton } from "@/components/SubmitButton";
import { AdminNav } from "@/components/admin/AdminNav";
import { BrandMark } from "@/components/BrandMark";
import { requireSuperAdmin } from "@/lib/auth";
import "../styles/admin.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Platform · OxynCRM" };

/** The platform console: its own plain frame, since the super admin may belong to no organization. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireSuperAdmin();
  return (
    <div className="adm">
      <header className="adm-top">
        <Link href="/admin" className="brand adm-brand" aria-label="Platform console home">
          <BrandMark />
          <span className="brand-name">OxynCRM</span>
          <span className="adm-badge">Platform</span>
        </Link>
        <div className="adm-me">
          {me.orgId && (
            <Link href="/" className="btn btn-sm">
              Back to the app
            </Link>
          )}
          <span className="adm-who" title={me.email}>
            {me.name}
          </span>
          <form action={logout}>
            <SubmitButton className="btn btn-sm btn-quiet" pendingText="Signing out…">
              Sign out
            </SubmitButton>
          </form>
        </div>
      </header>
      <main className="adm-main">
        <AdminNav />
        {children}
      </main>
    </div>
  );
}
