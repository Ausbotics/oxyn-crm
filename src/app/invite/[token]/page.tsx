import Link from "next/link";
import { logout } from "@/app/session-actions";
import { InviteJoin } from "@/components/auth/InviteJoin";
import { AuthFrame, AuthHead } from "@/components/AuthFrame";
import { getViewer, membershipsOf } from "@/lib/auth";
import { getRepositories } from "@/server/repositories";

export const dynamic = "force-dynamic";
export const metadata = { title: "You're invited · OxynCRM" };

const ROLE_WORD = { owner: "an owner", admin: "an admin", member: "a member" } as const;

/** The invite link: /invite/<Better Auth invitation id>. */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const repos = await getRepositories();
  const [invite, viewer] = await Promise.all([repos.invitations.findDetail(token), getViewer()]);
  const inviter = invite?.inviterName?.trim() || "your admin";

  const dead = (title: string, line: React.ReactNode) => (
    <AuthFrame>
      <AuthHead title={title} mascot mood="sad">
        {line}
      </AuthHead>
      <Link href={viewer ? "/" : "/login"} className="btn btn-primary btn-lg auth-wide-btn">
        {viewer ? "Go to the app" : "Go to sign in"}
      </Link>
    </AuthFrame>
  );

  if (!invite) return dead("This link doesn't work", "Check that you copied the whole link. If it still doesn't work, ask your admin for a new one.");

  const mine = viewer ? await membershipsOf(viewer.id) : [];
  const alreadyIn = mine.some((m) => m.orgId === invite.orgId);
  if (alreadyIn) {
    return (
      <AuthFrame>
        <AuthHead title={`You're already in ${invite.orgName}`} mascot>
          Nothing else to do here.
        </AuthHead>
        <Link href="/" className="btn btn-primary btn-lg auth-wide-btn">
          Open the app
        </Link>
      </AuthFrame>
    );
  }
  if (invite.status === "canceled") return dead("This invite was cancelled", `${inviter} cancelled it. Ask them to send you a new link if you still need one.`);
  if (invite.status !== "pending") return dead("This invite was already used", "Each invite link works once. Sign in, or ask your admin for a new link.");
  if (invite.expiresAt < new Date()) return dead("This invite has expired", `Invite links work for 7 days. Ask ${inviter} to send you a new one.`);
  if (invite.orgSuspended) return dead(`${invite.orgName} is paused`, "This organization can't take new people right now. Ask its owner what's going on.");

  const head = (
    <AuthHead title={`Join ${invite.orgName}`} mascot>
      <b className="auth-email">{inviter}</b> invited you to join as {ROLE_WORD[invite.role]}. You&apos;ll see when people click the links in your emails, and how your team is doing.
    </AuthHead>
  );

  if (viewer && viewer.email.toLowerCase() !== invite.email.toLowerCase()) {
    return (
      <AuthFrame>
        {head}
        <div className="notice notice-info" role="status">
          <span>
            This invite is for <b>{invite.email}</b>, but you&apos;re signed in as <b>{viewer.email}</b>. Sign out, then open the link again.
          </span>
        </div>
        <form action={logout}>
          <input type="hidden" name="next" value={`/invite/${invite.id}`} />
          <button type="submit" className="btn btn-primary btn-lg auth-wide-btn">
            Sign out and continue
          </button>
        </form>
      </AuthFrame>
    );
  }

  // Someone moved over from the old sign-in has an account but never had a password: they choose one here.
  const mode = viewer
    ? "accept"
    : (await repos.users.hasPassword(invite.email))
      ? "signin"
      : (await repos.users.findByEmail(invite.email))
        ? "setpassword"
        : "signup";
  return (
    <AuthFrame foot={mode === "accept" ? <>Signed in as {viewer?.email}.</> : undefined}>
      {head}
      <InviteJoin invitationId={invite.id} email={invite.email} orgName={invite.orgName} mode={mode} />
    </AuthFrame>
  );
}
