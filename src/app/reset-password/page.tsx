import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";
import { AuthFrame, AuthHead } from "@/components/AuthFrame";

export const dynamic = "force-dynamic";
export const metadata = { title: "Choose a new password · OxynCRM" };

type SP = Promise<Record<string, string | string[] | undefined>>;

/** Where a password reset link from an owner or admin lands. Better Auth adds ?token=... (or ?error=INVALID_TOKEN). */
export default async function ResetPasswordPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const token = typeof sp.token === "string" ? sp.token : "";
  if (!token || sp.error) {
    return (
      <AuthFrame>
        <AuthHead title="This link doesn't work" mascot mood="sad">
          Reset links work once and expire after 24 hours. Ask your organization&apos;s owner or admin for a new one.
        </AuthHead>
        <Link href="/login" className="btn btn-primary btn-lg auth-wide-btn">
          Go to sign in
        </Link>
      </AuthFrame>
    );
  }
  return (
    <AuthFrame>
      <AuthHead title="Choose a new password" mascot>
        Pick something you&apos;ll remember. You&apos;ll sign in with it straight after.
      </AuthHead>
      <ResetPasswordForm token={token} />
    </AuthFrame>
  );
}
