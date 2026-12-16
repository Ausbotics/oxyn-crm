"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireViewer, membershipsOf } from "@/lib/auth";
import { logError } from "@/lib/log";
import { getAuth } from "@/server/auth/auth";

/** Switches the organization the agent is being connected to, then shows the same consent screen again. */
export async function switchConsentOrg(form: FormData) {
  const viewer = await requireViewer();
  const back = String(form.get("back") ?? "");
  const org = String(form.get("org") ?? "");
  const safeBack = back.startsWith("/oauth/consent?") && back.length < 4000 ? back : "/";
  const mine = await membershipsOf(viewer.id);
  if (mine.some((m) => m.orgId === org && !m.suspended && !m.paused)) {
    const auth = await getAuth();
    await auth.api.setActiveOrganization({ headers: await headers(), body: { organizationId: org } }).catch((err) => {
      logError("[oxyn] could not switch organization on the consent screen", err);
    });
  }
  redirect(safeBack);
}
