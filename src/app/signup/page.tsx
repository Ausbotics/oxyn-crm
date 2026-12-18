import Link from "next/link";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/auth/SignupForm";
import { SignupShowcase } from "@/components/auth/LoginShowcase";
import { AuthFrame, AuthHead } from "@/components/AuthFrame";
import { getViewer } from "@/lib/auth";
import { providerErrorText } from "@/components/auth/errors";
import { providerButtons } from "@/server/auth/providers";

export const dynamic = "force-dynamic";
export const metadata = { title: "Start your organization · OxynCRM" };

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const viewer = await getViewer();
  if (viewer) redirect(viewer.orgId ? "/" : "/signup/organization");

  return (
    <AuthFrame
      wide
      showcase={<SignupShowcase />}
      foot={
        <>
          Already have an account? <Link href="/login">Sign in</Link>
        </>
      }
    >
      <AuthHead title="Start your organization">
        Make your account, name your team, and you&apos;re in. It takes a minute.
      </AuthHead>
      {providerError(sp.error)}
      <SignupForm providers={providerButtons()} />
    </AuthFrame>
  );
}

/** Set when a Google sign-up comes back without an account. Only known codes are put into words. */
function providerError(code: unknown) {
  const text = providerErrorText(code);
  return text ? (
    <div className="notice notice-error auth-error" role="alert">
      {text}
    </div>
  ) : null;
}
