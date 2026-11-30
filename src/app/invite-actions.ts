"use server";

/** Joining from an invite link for someone who has an account row but never had a password. */

import { service } from "@/server/services/base";
import { InviteAccountService } from "@/server/services/invite-account.service";
import { TeamError } from "@/server/services/team.service";

/**
 * Sets the first password for the person the invitation was sent to. The service checks the
 * invitation is pending, not expired, for exactly that email, and that no password exists yet.
 * The browser then signs in with it and accepts the invitation as usual.
 */
export async function choosePasswordForInvite(invitationId: string, password: string): Promise<{ error?: string }> {
  try {
    await (await service(InviteAccountService)).setPasswordFromInvite(String(invitationId), String(password));
    return {};
  } catch (err) {
    if (err instanceof TeamError) return { error: err.message };
    console.error("[openrate] could not set password from invite", err);
    return { error: "Something went wrong just now. Please try again." };
  }
}
