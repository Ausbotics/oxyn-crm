import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { AuthFrame, AuthHead } from "@/components/AuthFrame";
import { getViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in · OxynCRM" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function LoginPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined;
  if (await getViewer()) redirect(next ?? "/");

  return (
    <AuthFrame foot="Forgot your password? Ask your organization's owner or admin for a reset link.">
      <AuthHead title="Welcome back!" mascot>
        Sign in to your team's lead list, follow-ups and league.
      </AuthHead>
      {sp.reset === "1" && (
        <div className="notice notice-ok auth-error" role="status">
          Your password is changed. Sign in with the new one.
        </div>
      )}
      <LoginForm next={next} email={typeof sp.email === "string" ? sp.email : undefined} />
    </AuthFrame>
  );
}
