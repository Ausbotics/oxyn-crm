"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser, requireViewer } from "@/lib/auth";
import { getAuth } from "@/server/auth/auth";
import { ctxOf, service } from "@/server/services/base";
import { OrganizationService } from "@/server/services/organization.service";
import { problem, text } from "./action-helpers";
import { logError } from "@/lib/log";

export type OrgFormState = { error?: string; field?: string; next?: string };

export async function createOrganization(_prev: OrgFormState, form: FormData): Promise<OrgFormState> {
  const viewer = await requireViewer();
  let orgId: string;
  try {
    const org = await (await service(OrganizationService)).create(viewer, { name: text(form, "org"), timezone: text(form, "timezone") });
    orgId = org.id;
  } catch (err) {
    return problem(err, "could not create organization");
  }
  const auth = await getAuth();
  await auth.api.setActiveOrganization({ headers: await headers(), body: { organizationId: orgId } }).catch((err) => {
    logError("[oxyn] could not open the new organization", err);
  });
  revalidatePath("/", "layout");
  return { next: viewer.onboardedAt ? "/" : "/onboarding" };
}

export type OrgSettingsState = { error?: string; field?: string; saved?: number };

export async function saveOrganization(_prev: OrgSettingsState, form: FormData): Promise<OrgSettingsState> {
  const user = await requireUser();
  try {
    await (await service(OrganizationService)).update(ctxOf(user), {
      name: text(form, "name"),
      slug: text(form, "slug"),
      timezone: text(form, "timezone"),
      slackWebhookUrl: form.has("slack") ? text(form, "slack") : undefined,
    });
  } catch (err) {
    return problem(err, "could not save organization");
  }
  revalidatePath("/", "layout");
  return { saved: Date.now() };
}

export async function deleteOrganization(_prev: OrgFormState, form: FormData): Promise<OrgFormState> {
  const user = await requireUser();
  try {
    await (await service(OrganizationService)).delete(ctxOf(user), text(form, "confirm"));
  } catch (err) {
    return problem(err, "could not delete organization");
  }
  revalidatePath("/", "layout");
  redirect("/");
}

