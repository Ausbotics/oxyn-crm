import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";
import { AuthFrame, AuthHead } from "@/components/AuthFrame";
import { LoginShowcase } from "@/components/auth/LoginShowcase";
import { ProviderSignIn } from "@/components/auth/ProviderSignIn";
import { providerErrorText } from "@/components/auth/errors";
import { providerButtons } from "@/server/auth/providers";
import { getViewer } from "@/lib/auth";
import { safeNext } from "@/lib/safe-next";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in · OxynCRM" };

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: SP;
}) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  // Connecting an agent (MCP OAuth) sends people here with a signed request (sig=…). Asked to sign in again
  // (prompt=login), they stay on the form even if already signed in, and sign-in carries the request on.
  const connecting = typeof sp.sig === "string";
  if (!connecting && (await getViewer())) redirect(next ?? "/");
  // Set when a Google sign-in comes back without signing in. Only known codes are put into words.
  const providerError = providerErrorText(sp.error);

  return (
    <AuthFrame
      showcase={<LoginShowcase />}
      foot={
        <>
          New to OxynCRM? <Link href="/signup">Start your organization</Link>
        </>
      }
    >
      <AuthHead title={connecting ? "Sign in to connect an agent" : "Welcome back"}>
        {connecting
          ? "Next, review what the agent can do, then allow or deny."
          : "Pick up your leads, follow-ups and league where you left off."}
      </AuthHead>
      {sp.deleted === "1" && (
        <div className="notice notice-ok auth-error" role="status">
          Your account and its data are deleted.
        </div>
      )}
      {sp.reset === "1" && (
        <div className="notice notice-ok auth-error" role="status">
          Your password is changed. Sign in with the new one.
        </div>
      )}
      {providerError && (
        <div className="notice notice-error auth-error" role="alert">
          {providerError}
        </div>
      )}
      <ProviderSignIn providers={providerButtons()} mode="login" next={next} />
      <LoginForm
        next={next}
        email={typeof sp.email === "string" ? sp.email : undefined}
      />
    </AuthFrame>
  );
}
