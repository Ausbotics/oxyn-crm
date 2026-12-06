"use server";

import { service } from "@/server/services/base";
import { InviteAccountService } from "@/server/services/invite-account.service";
import { TeamError } from "@/server/services/team.service";

export async function choosePasswordForInvite(invitationId: string, password: string): Promise<{ error?: string }> {
  try {
    await (await service(InviteAccountService)).setPasswordFromInvite(String(invitationId), String(password));
    return {};
  } catch (err) {
    if (err instanceof TeamError) return { error: err.message };
    console.error("[oxyn] could not set password from invite", err);
    return { error: "Something went wrong just now. Please try again." };
  }
}
