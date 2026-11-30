import Link from "next/link";
import { SignupForm } from "@/components/auth/SignupForm";
import { AuthFrame, AuthHead } from "@/components/AuthFrame";
import { logout } from "@/app/session-actions";
import { membershipsOf, requireViewer } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const metadata = { title: "Create an organization · OxynCRM" };

/**
 * Signed in, making an organization: someone with none yet, someone adding another one,
 * or someone whose organizations are all paused (they're told why first).
 */
export default async function NewOrganizationPage() {
  const viewer = await requireViewer();
  const mine = await membershipsOf(viewer.id);
  const paused = mine.filter((m) => m.suspended || m.paused);
  const allPaused = mine.length > 0 && paused.length === mine.length;
  const first = viewer.name.trim().split(/\s+/)[0] || "there";

  const signOut = (
    <form action={logout} className="inline-form">
      <button type="submit" className="link-btn">
        Sign out
      </button>
    </form>
  );

  if (allPaused) {
    const names = paused.map((m) => m.name);
    return (
      <AuthFrame foot={<>Signed in as {viewer.email}. {signOut}</>}>
        <AuthHead title={names.length === 1 ? "This organization is paused" : "Your organizations are paused"} mascot mood="sad">
          {paused.length === 1 ? (
            paused[0].suspended ? (
              <>
                <b className="auth-email">{names[0]}</b> has been paused by the people who run OxynCRM, so it can&apos;t be opened right now.
              </>
            ) : (
              <>
                You&apos;ve been paused in <b className="auth-email">{names[0]}</b> by its owner or admin, so you can&apos;t use it right now.
              </>
            )
          ) : (
            <>
              {paused.map((m) => `${m.name} (${m.suspended ? "paused by OxynCRM" : "you are paused there"})`).join(", ")}. None of them can be opened right now.
            </>
          )}{" "}
          Nothing has been deleted. Ask your organization&apos;s owner or admin to turn you back on, or contact OxynCRM support.
        </AuthHead>
        <details className="auth-more">
          <summary>Start a different organization instead</summary>
          <SignupForm account={false} cta="Create organization" />
        </details>
      </AuthFrame>
    );
  }

  const another = mine.length > 0;
  return (
    <AuthFrame
      foot={
        <>
          Signed in as {viewer.email}. {another ? <Link href="/">Back to the app</Link> : signOut}
        </>
      }
    >
      <AuthHead title={another ? "Create another organization" : `Hi ${first}! Name your organization`} mascot>
        {another
          ? "A separate team with its own people, emails and leads. You'll be its owner."
          : "You're not in an organization yet. Start one and invite your team, or ask your admin for an invite link."}
      </AuthHead>
      <SignupForm account={false} cta="Create organization" />
    </AuthFrame>
  );
}
