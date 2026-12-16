import Link from "next/link";
import { redirect } from "next/navigation";
import { SignupForm } from "@/components/auth/SignupForm";
import { SignupShowcase } from "@/components/auth/LoginShowcase";
import { AuthFrame, AuthHead } from "@/components/AuthFrame";
import { getViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Start your organization · OxynCRM" };

export default async function SignupPage() {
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
      <SignupForm />
    </AuthFrame>
  );
}
