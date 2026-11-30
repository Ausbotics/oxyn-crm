import Link from "next/link";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/auth/SignupForm";
import { AuthFrame, AuthHead } from "@/components/AuthFrame";
import { getViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Start your organization · OxynCRM" };

/** A new owner: their account and their organization in one go, then the short setup. */
export default async function SignupPage() {
  const viewer = await getViewer();
  if (viewer) redirect(viewer.orgId ? "/" : "/signup/organization");

  return (
    <AuthFrame
      about
      foot={
        <>
          Already have an account? <Link href="/login">Sign in</Link>
        </>
      }
    >
      <AuthHead title="Start your organization" mascot>
        Make your account, name your team, and you&apos;re in. It takes a minute.
      </AuthHead>
      <SignupForm />
    </AuthFrame>
  );
}
